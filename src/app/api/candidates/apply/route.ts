import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { uploadCvToGoogleDrive } from "@/lib/google-drive";
import { judgeCvWithGemini, extractTextPreviewFromBuffer } from "@/lib/gemini-judge";
import { DEFAULT_SEED_JOBS } from "@/lib/hr-data";
import { JobPosting } from "@/types/hr.types";

const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB

function sanitizeFilename(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();

    const fullName = String(formData.get("fullName") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const linkedinUrl = String(formData.get("linkedinUrl") || "").trim();
    const portfolioUrl = String(formData.get("portfolioUrl") || "").trim();
    const yearsExperience = Number(formData.get("yearsExperience") || 0) || 0;
    const currentTitle = String(formData.get("currentTitle") || "").trim();
    const coverNote = String(formData.get("coverNote") || "").trim();
    const jobIdRaw = formData.get("jobId");
    const jobId = jobIdRaw ? Number(jobIdRaw) : null;
    const jobTitleFallback = String(formData.get("jobTitle") || "").trim();
    const cvFile = formData.get("cv") as File | null;

    if (!fullName || !email) {
      return NextResponse.json(
        { error: "Full name and email address are required." },
        { status: 400 }
      );
    }

    if (!cvFile || typeof cvFile === "string" || cvFile.size === 0) {
      return NextResponse.json(
        { error: "Please attach your CV / Resume file (PDF, DOCX, or TXT)." },
        { status: 400 }
      );
    }

    if (cvFile.size > MAX_CV_BYTES) {
      return NextResponse.json(
        { error: "CV file exceeds 10 MB limit." },
        { status: 400 }
      );
    }

    // 1. Resolve target job details from Supabase (or default seed fallback)
    let job: Pick<
      JobPosting,
      "title" | "department" | "experience_level" | "required_skills" | "description"
    > & { id: number | null } = {
      id: jobId,
      title: jobTitleFallback || "General Application",
      department: "General",
      experience_level: "Mid-Senior",
      required_skills: [],
      description: `Candidate applied for ${jobTitleFallback || "General Application"}.`,
    };

    if (jobId) {
      const { data: dbJob } = await supabaseAdmin
        .from("jobs")
        .select("*")
        .eq("id", jobId)
        .maybeSingle();

      if (dbJob) {
        job = dbJob as JobPosting;
      } else {
        const seedMatch = DEFAULT_SEED_JOBS[jobId - 1];
        if (seedMatch) {
          job = { ...seedMatch, id: null };
        }
      }
    }

    const arrayBuffer = await cvFile.arrayBuffer();
    const cvBuffer = Buffer.from(arrayBuffer);
    const cvMimeType = cvFile.type || "application/octet-stream";
    const safeName = sanitizeFilename(fullName) || "Candidate";
    const safeRole = sanitizeFilename(job.title) || "Role";
    const safeOrig = sanitizeFilename(cvFile.name) || "cv.pdf";
    const driveFileName = `${safeName}_${safeRole}_${Date.now()}_${safeOrig}`;

    const extractedText = extractTextPreviewFromBuffer(
      cvBuffer,
      cvFile.name,
      cvMimeType
    );

    // 2. Upload CV to Google Drive folder & judge CV with Gemini AI in parallel
    const [driveResult, aiResult] = await Promise.all([
      uploadCvToGoogleDrive({
        fileName: driveFileName,
        mimeType: cvMimeType,
        buffer: cvBuffer,
      }),
      judgeCvWithGemini({
        candidateName: fullName,
        candidateEmail: email,
        yearsExperience,
        currentTitle,
        coverNote,
        job,
        cvBuffer,
        cvFileName: cvFile.name,
        cvMimeType,
        extractedText,
      }),
    ]);

    const warnings: string[] = [];
    if (!driveResult.success && driveResult.error) {
      warnings.push(`Google Drive: ${driveResult.error}`);
      // Persist local fallback backup so admin can sync to Drive once OAuth is fixed
      try {
        const backupDir = path.join(process.cwd(), ".cv-backups");
        fs.mkdirSync(backupDir, { recursive: true });
        fs.writeFileSync(path.join(backupDir, driveFileName), cvBuffer);
      } catch (backupErr) {
        console.warn("[CandidateApply] Local CV backup failed:", backupErr);
      }
    }
    if (aiResult.error) {
      warnings.push(`Gemini AI: ${aiResult.error}`);
    }

    // 3. Persist candidate information + Drive link + Gemini AI score into Supabase
    const judgment = aiResult.judgment;
    const candidatePayload = {
      job_id: job.id,
      job_title: job.title,
      full_name: fullName,
      email,
      phone,
      linkedin_url: linkedinUrl,
      portfolio_url: portfolioUrl,
      years_experience: yearsExperience,
      current_title: currentTitle,
      cover_note: coverNote,
      cv_file_name: cvFile.name,
      cv_mime_type: cvMimeType,
      cv_file_size: cvFile.size,
      cv_drive_file_id: driveResult.fileId || null,
      cv_drive_url: driveResult.webViewLink || null,
      cv_storage_status: driveResult.success ? "uploaded" : "failed",
      cv_storage_error: driveResult.error || null,
      cv_extracted_text: (aiResult.extractedText || extractedText || "").slice(0, 20000) || null,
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
      hr_status:
        judgment && judgment.score >= 80
          ? "shortlisted"
          : "pending",
      hr_notes: "",
    };

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("candidates")
      .insert([candidatePayload])
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        {
          error: `Supabase insert failed: ${insertError.message}. Make sure you ran supabase-schema.sql in Supabase SQL Editor.`,
          driveUploaded: driveResult.success,
          driveUrl: driveResult.webViewLink || null,
          aiJudgment: judgment || null,
          warnings,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      candidate: inserted,
      driveUploaded: driveResult.success,
      aiJudged: !!judgment,
      warnings,
    });
  } catch (err: any) {
    console.error("[CandidateApply] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to submit application" },
      { status: 500 }
    );
  }
}
