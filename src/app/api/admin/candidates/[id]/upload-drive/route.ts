import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyCaller } from "@/lib/auth-helper";
import { uploadCvToGoogleDrive } from "@/lib/google-drive";
import { CandidateApplication } from "@/types/hr.types";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required" },
        { status: 403 }
      );
    }

    const candidateId = Number(params.id);
    if (!candidateId) {
      return NextResponse.json({ error: "Invalid candidate id" }, { status: 400 });
    }

    const { data: cand, error: fetchErr } = await supabaseAdmin
      .from("candidates")
      .select("*")
      .eq("id", candidateId)
      .single();

    if (fetchErr || !cand) {
      return NextResponse.json(
        { error: fetchErr?.message || "Candidate not found" },
        { status: 404 }
      );
    }

    const candidate = cand as CandidateApplication;
    let fileBuffer: Buffer | null = null;
    let fileName = candidate.cv_file_name || `candidate_${candidateId}.pdf`;
    let mimeType = candidate.cv_mime_type || "application/pdf";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const uploadedFile = formData.get("cv") as File | null;
      if (uploadedFile && typeof uploadedFile !== "string" && uploadedFile.size > 0) {
        fileBuffer = Buffer.from(await uploadedFile.arrayBuffer());
        fileName = uploadedFile.name;
        mimeType = uploadedFile.type || mimeType;
      }
    }

    // Fallback to local backup if no new file was attached
    if (!fileBuffer) {
      const backupDir = path.join(process.cwd(), ".cv-backups");
      if (fs.existsSync(backupDir)) {
        const files = fs.readdirSync(backupDir);
        const safeOrig = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_");
        const match = files.find((f) => f.endsWith(`_${safeOrig}`) || f === safeOrig);
        if (match) {
          fileBuffer = fs.readFileSync(path.join(backupDir, match));
        }
      }
    }

    if (!fileBuffer) {
      return NextResponse.json(
        {
          error:
            "No local CV backup found for this candidate. Please select the CV file directly to upload it to Google Drive.",
        },
        { status: 400 }
      );
    }

    const driveName = `${candidate.full_name.replace(/[^a-zA-Z0-9._-]+/g, "_")}_${Date.now()}_${fileName}`;
    const driveRes = await uploadCvToGoogleDrive({
      fileName: driveName,
      mimeType,
      buffer: fileBuffer,
    });

    if (!driveRes.success) {
      await supabaseAdmin
        .from("candidates")
        .update({
          cv_storage_status: "failed",
          cv_storage_error: driveRes.error || "Drive upload failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", candidateId);

      return NextResponse.json(
        { error: driveRes.error || "Google Drive upload failed" },
        { status: 400 }
      );
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("candidates")
      .update({
        cv_file_name: fileName,
        cv_mime_type: mimeType,
        cv_file_size: fileBuffer.length,
        cv_drive_file_id: driveRes.fileId || null,
        cv_drive_url: driveRes.webViewLink || null,
        cv_storage_status: "uploaded",
        cv_storage_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", candidateId)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, candidate: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to upload CV to Google Drive" },
      { status: 500 }
    );
  }
}
