import { NextResponse } from "next/server";
import { verifyCaller } from "@/lib/auth-helper";
import { getCandidates, getJobs } from "@/lib/hr-data";
import { getGeminiCandidateModels } from "@/lib/gemini-judge";

export async function POST(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.authenticated) {
      return NextResponse.json(
        { error: auth.error || "Authentication required" },
        { status: 401 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const mode = body.mode === "query" ? "query" : "brief";
    const question = String(body.question || "").trim();

    const [{ candidates }, { jobs }] = await Promise.all([
      getCandidates(),
      getJobs(false),
    ]);

    const candidateSummary = candidates.slice(0, 40).map((c) => ({
      id: c.id,
      name: c.full_name,
      role: c.job_title,
      years_exp: c.years_experience,
      ai_score: c.ai_score,
      ai_verdict: c.ai_verdict,
      hr_status: c.hr_status,
      skills: c.ai_skills || [],
      strengths: c.ai_strengths || [],
      weaknesses: c.ai_weaknesses || [],
      summary: c.ai_summary || "",
    }));

    const jobsSummary = jobs.map((j) => ({
      id: j.id,
      title: j.title,
      department: j.department,
      status: j.status,
      required_skills: j.required_skills || [],
    }));

    const prompt =
      mode === "brief"
        ? `You are an Executive AI HR Strategist. Analyze this live hiring pipeline and return ONLY valid JSON.

--- OPEN JOBS ---
${JSON.stringify(jobsSummary)}

--- CANDIDATES (${candidates.length} total) ---
${JSON.stringify(candidateSummary)}

Return JSON:
{
  "headline": "<1 crisp sentence summarizing overall pipeline health & talent quality>",
  "top_picks": [
    { "id": <number>, "name": "<name>", "role": "<role>", "reason": "<1 concise sentence why to interview now>" }
  ],
  "skill_gaps": ["<gap 1>", "<gap 2>"],
  "next_actions": ["<actionable HR step 1>", "<actionable HR step 2>", "<actionable HR step 3>"]
}`
        : `You are an AI Talent Copilot for an HR team. Answer the recruiter's question using ONLY the live candidate and job data below. Return ONLY valid JSON.

--- QUESTION ---
${question}

--- OPEN JOBS ---
${JSON.stringify(jobsSummary)}

--- CANDIDATES ---
${JSON.stringify(candidateSummary)}

Return JSON:
{
  "answer": "<clear, concise, actionable answer referencing specific candidate names and scores>",
  "matchedCandidateIds": [<array of relevant candidate numeric IDs>]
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
              temperature: 0.25,
              maxOutputTokens: 1000,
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

      const parsed = JSON.parse(cleaned);
      return NextResponse.json({
        success: true,
        mode,
        modelUsed: cleanModel,
        data: parsed,
      });
    }

    return NextResponse.json(
      { error: lastError || "Gemini AI insights failed" },
      { status: 500 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate AI insights" },
      { status: 500 }
    );
  }
}
