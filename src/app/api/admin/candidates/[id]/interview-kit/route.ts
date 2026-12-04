import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyCaller } from "@/lib/auth-helper";
import { getGeminiCandidateModels } from "@/lib/gemini-judge";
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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const candidateId = Number(params.id);
    const body = await req.json();
    const type = body.type as "questions" | "invite_email" | "rejection_email";

    const { data: cand, error } = await supabaseAdmin
      .from("candidates")
      .select("*")
      .eq("id", candidateId)
      .single();

    if (error || !cand) {
      return NextResponse.json(
        { error: error?.message || "Candidate not found" },
        { status: 404 }
      );
    }

    const c = cand as CandidateApplication;

    const prompt =
      type === "questions"
        ? `You are a Senior Technical Interviewer. Create 5 targeted interview questions for ${c.full_name} applying for "${c.job_title}".
Tailor the questions to probe their identified gaps (${(c.ai_weaknesses || []).join("; ") || "general role fit"}) and validate their strengths (${(c.ai_strengths || []).join("; ") || "core skills"}).
Return ONLY valid JSON:
{
  "questions": [
    { "topic": "<short topic>", "question": "<interview question>", "what_to_look_for": "<1 sentence rubric>" }
  ]
}`
        : type === "invite_email"
        ? `Write a warm, professional interview invitation email to ${c.full_name} (${c.email}) for the "${c.job_title}" role. Mention 1-2 specific strengths from their background (${(c.ai_strengths || []).slice(0, 2).join(", ") || "their relevant experience"}). Keep it concise and ready to send.
Return ONLY valid JSON:
{
  "subject": "<email subject>",
  "body": "<email body>"
}`
        : `Write a respectful, encouraging rejection email to ${c.full_name} (${c.email}) for the "${c.job_title}" role, thanking them for applying and inviting them to stay in touch for future openings.
Return ONLY valid JSON:
{
  "subject": "<email subject>",
  "body": "<email body>"
}`;

    const models = getGeminiCandidateModels();
    let lastError = "";

    for (const model of models) {
      const cleanModel = model.replace(/^models\//, "");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 900,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        lastError = `${cleanModel} (${res.status}): ${await res.text()}`;
        continue;
      }

      const data = await res.json();
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const cleaned = raw
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      return NextResponse.json({
        success: true,
        type,
        modelUsed: cleanModel,
        result: JSON.parse(cleaned),
      });
    }

    return NextResponse.json(
      { error: lastError || "Failed to generate AI interview kit" },
      { status: 500 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate AI kit" },
      { status: 500 }
    );
  }
}
