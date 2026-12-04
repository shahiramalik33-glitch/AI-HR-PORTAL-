import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyCaller } from "@/lib/auth-helper";
import { downloadDriveFile } from "@/lib/google-drive";
import { judgeCvWithGemini } from "@/lib/gemini-judge";
import { CandidateApplication, JobPosting } from "@/types/hr.types";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required to judge CVs" },
        { status: 403 }
      );
    }

    const candidateId = Number(params.id);
    if (!candidateId) {
      return NextResponse.json(
        { error: "Invalid candidate id" },
        { status: 400 }
      );
    }

    const { data: candidate, error: candError } = await supabaseAdmin
      .from("candidates")
      .select("*")
      .eq("id", candidateId)
      .single();

    if (candError || !candidate) {
      return NextResponse.json(
        { error: candError?.message || "Candidate not found" },
        { status: 404 }
      );
    }

    const typedCand = candidate as CandidateApplication;

    // Lookup associated job
    let job: Pick<
      JobPosting,
      "title" | "department" | "experience_level" | "required_skills" | "description"
    > = {
      title: typedCand.job_title,
      department: "General",
      experience_level: "Mid-Senior",
      required_skills: [],
      description: `Candidate applied for ${typedCand.job_title}.`,
    };

    if (typedCand.job_id) {
      const { data: dbJob } = await supabaseAdmin
        .from("jobs")
        .select("*")
        .eq("id", typedCand.job_id)
        .maybeSingle();
      if (dbJob) {
        job = dbJob as JobPosting;
      }
    }

    // Download CV from Google Drive if available
    let cvBuffer: Buffer | undefined;
    let cvMimeType = typedCand.cv_mime_type || "application/pdf";
    if (typedCand.cv_drive_file_id) {
      const downloaded = await downloadDriveFile(typedCand.cv_drive_file_id);
      if (downloaded.buffer) {
        cvBuffer = downloaded.buffer;
        cvMimeType = downloaded.mimeType || cvMimeType;
      }
    }

    const aiResult = await judgeCvWithGemini({
      candidateName: typedCand.full_name,
      candidateEmail: typedCand.email,
      yearsExperience: Number(typedCand.years_experience) || 0,
      currentTitle: typedCand.current_title,
      coverNote: typedCand.cover_note,
      job,
      cvBuffer,
      cvFileName: typedCand.cv_file_name,
      cvMimeType,
      extractedText: typedCand.cv_extracted_text || undefined,
    });

    if (aiResult.error || !aiResult.judgment) {
      await supabaseAdmin
        .from("candidates")
        .update({
          ai_status: "failed",
          ai_error: aiResult.error || "Gemini evaluation failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", candidateId);

      return NextResponse.json(
        { error: aiResult.error || "Gemini evaluation failed" },
        { status: 500 }
      );
    }

    const judgment = aiResult.judgment;
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("candidates")
      .update({
        ai_score: judgment.score,
        ai_verdict: judgment.verdict,
        ai_summary: judgment.summary,
        ai_strengths: judgment.strengths,
        ai_weaknesses: judgment.weaknesses,
        ai_skills: judgment.extracted_skills,
        ai_recommended_role: judgment.recommended_role,
        ai_model_used: judgment.model_used,
        ai_judged_at: new Date().toISOString(),
        ai_status: "completed",
        ai_error: null,
        cv_extracted_text:
          aiResult.extractedText || typedCand.cv_extracted_text,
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
      { error: err.message || "Failed to re-judge candidate CV" },
      { status: 500 }
    );
  }
}
