import { NextResponse } from "next/server";
import { getJobs, getCandidates } from "@/lib/hr-data";
import { verifyCaller } from "@/lib/auth-helper";
import { getGeminiCandidateModels } from "@/lib/gemini-judge";

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { messages = [] }: { messages: ChatMessage[] } = body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured in .env.local" },
        { status: 500 }
      );
    }

    const caller = await verifyCaller(req);
    const { jobs } = await getJobs(true);

    const jobsContext = jobs
      .map(
        (j, idx) =>
          `${idx + 1}. **${j.title}** (${j.department} · ${j.location} · ${j.employment_type} · ${j.salary_range}) | Skills: ${(
            j.required_skills || []
          ).join(", ")} | ${j.description}`
      )
      .join("\n");

    let candidateContext = "";
    if (caller.authenticated) {
      const { candidates } = await getCandidates();
      if (candidates.length > 0) {
        candidateContext = `\n--- CANDIDATE PIPELINE (${candidates.length} applicants) ---\n${candidates
          .slice(0, 25)
          .map(
            (c, i) =>
              `${i + 1}. ${c.full_name} | Role: ${c.job_title} | Exp: ${
                c.years_experience
              } yrs | AI Score: ${c.ai_score ?? "N/A"}/100 (${
                c.ai_verdict || "Pending"
              }) | HR Status: ${c.hr_status}`
          )
          .join("\n")}`;
      }
    }

    const systemPrompt = `You are "HR Portal Assistant", the AI HR and recruitment assistant for the HR Portal.
You have live access to open job positions:

--- OPEN JOB POSITIONS ---
${jobsContext || "No open positions found."}
${candidateContext}

Guidelines:
1. Help applicants understand open roles, required skills, and how to submit their CV on /apply.
2. When an authenticated HR team member asks about candidates, summarize rankings, Gemini AI scores, and pipeline statuses accurately from the data above.
3. Keep answers concise, clear, and helpful.`;

    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
    for (const msg of messages) {
      if (msg.role === "user") {
        contents.push({ role: "user", parts: [{ text: msg.content }] });
      } else if (msg.role === "assistant") {
        contents.push({ role: "model", parts: [{ text: msg.content }] });
      }
    }

    if (contents.length === 0) {
      return NextResponse.json(
        { error: "No user message provided" },
        { status: 400 }
      );
    }

    const candidateModels = getGeminiCandidateModels();

    let replyText = "";
    let lastError = "";
    for (const model of candidateModels) {
      const cleanModel = model.replace(/^models\//, "");
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.6, maxOutputTokens: 900 },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        replyText =
          data.candidates?.[0]?.content?.parts?.[0]?.text ||
          "I couldn't generate a response. Please try again.";
        break;
      } else {
        lastError = await res.text();
      }
    }

    if (!replyText) {
      return NextResponse.json(
        { error: `Gemini API error: ${lastError}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ reply: replyText });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
