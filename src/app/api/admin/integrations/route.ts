import { NextResponse } from "next/server";
import { verifyCaller } from "@/lib/auth-helper";
import {
  checkDriveConnection,
  downloadDriveFile,
  listDriveCvs,
} from "@/lib/google-drive";
import { checkGeminiConnection, judgeCvWithGemini } from "@/lib/gemini-judge";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getJobs } from "@/lib/hr-data";

export async function GET(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.error }, { status: 401 });
    }

    const [driveStatus, driveFiles, geminiStatus, jobsRes, candCheck] =
      await Promise.all([
        checkDriveConnection(),
        listDriveCvs(),
        checkGeminiConnection(),
        getJobs(false),
        supabaseAdmin.from("candidates").select("id").limit(1),
      ]);

    const supabaseTablesReady =
      !jobsRes.schemaMissing &&
      (!candCheck.error ||
        !String(candCheck.error.message || "").includes("Could not find"));

    return NextResponse.json({
      supabase: {
        connected: true,
        projectId: "rvttsvvttibefirbzqrr",
        tablesReady: supabaseTablesReady,
        jobsCount: jobsRes.source === "supabase" ? jobsRes.jobs.length : 0,
        error: candCheck.error?.message || null,
      },
      googleDrive: driveStatus,
      driveFiles: driveFiles.files,
      gemini: geminiStatus,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to inspect integrations" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required" },
        { status: 403 }
      );
    }

    const body = await req.json();
    if (body.action !== "import_drive_cv") {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    const { fileId, fileName, webViewLink, jobId, candidateName, candidateEmail } =
      body;
    if (!fileId) {
      return NextResponse.json({ error: "fileId is required" }, { status: 400 });
    }

    const downloaded = await downloadDriveFile(fileId);
    if (downloaded.error || !downloaded.buffer) {
      return NextResponse.json(
        { error: downloaded.error || "Failed to download CV from Google Drive" },
        { status: 400 }
      );
    }

    const resolvedName =
      candidateName ||
      String(downloaded.name || fileName || "Drive Candidate")
        .replace(/\.[^.]+$/, "")
        .replace(/[_-]+/g, " ");

    let jobTitle = "General Application";
    let job: any = {
      id: null,
      title: jobTitle,
      department: "General",
      experience_level: "Mid-Senior",
      required_skills: [],
      description: "Imported CV from Google Drive for Gemini AI evaluation.",
    };

    if (jobId) {
      const { data: dbJob } = await supabaseAdmin
        .from("jobs")
        .select("*")
        .eq("id", Number(jobId))
        .maybeSingle();
      if (dbJob) {
        job = dbJob;
        jobTitle = dbJob.title;
      }
    }

    const aiResult = await judgeCvWithGemini({
      candidateName: resolvedName,
      candidateEmail: candidateEmail || "imported-from-drive@candidate.local",
      yearsExperience: 0,
      job,
      cvBuffer: downloaded.buffer,
      cvFileName: downloaded.name || fileName || "cv.pdf",
      cvMimeType: downloaded.mimeType || "application/pdf",
    });

    const judgment = aiResult.judgment;
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("candidates")
      .insert([
        {
          job_id: job.id || null,
          job_title: jobTitle,
          full_name: resolvedName,
          email: candidateEmail || "imported-from-drive@candidate.local",
          cv_file_name: downloaded.name || fileName || "cv.pdf",
          cv_mime_type: downloaded.mimeType || "application/pdf",
          cv_file_size: downloaded.buffer.length,
          cv_drive_file_id: fileId,
          cv_drive_url:
            webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
          cv_storage_status: "uploaded",
          cv_extracted_text: aiResult.extractedText || null,
          ai_score: judgment ? judgment.score : null,
          ai_verdict: judgment ? judgment.verdict : null,
          ai_summary: judgment ? judgment.summary : null,
          ai_strengths: judgment ? judgment.strengths : [],
          ai_weaknesses: judgment ? judgment.weaknesses : [],
          ai_skills: judgment ? judgment.extracted_skills : [],
          ai_recommended_role: judgment ? judgment.recommended_role : null,
          ai_model_used: judgment ? judgment.model_used : null,
          ai_judged_at: judgment ? new Date().toISOString() : null,
          ai_status: judgment ? "completed" : "failed",
          ai_error: aiResult.error || null,
          hr_status: judgment && judgment.score >= 80 ? "shortlisted" : "pending",
        },
      ])
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, candidate: inserted });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to import CV from Drive" },
      { status: 500 }
    );
  }
}
