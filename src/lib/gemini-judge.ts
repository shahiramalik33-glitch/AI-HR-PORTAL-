import zlib from "zlib";
import { AiVerdict, GeminiJudgment, JobPosting } from "@/types/hr.types";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getGeminiCandidateModels(): string[] {
  const requested = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  return Array.from(
    new Set([
      requested,
      "gemini-3.5-flash-lite",
      "gemini-3-flash-preview",
      "gemini-4-hydrogen",
      "gemini-3.8-flash",
      "gemini-flash-latest",
    ])
  );
}

/**
 * Extract plain text from a .docx buffer by reading word/document.xml from its ZIP container.
 * Uses Node's built-in zlib so no extra dependencies are needed.
 */
function extractDocxXmlText(buffer: Buffer): string {
  try {
    // Locate ZIP central directory / local file headers (PK\x03\x04)
    let offset = 0;
    const chunks: string[] = [];

    while (offset + 30 < buffer.length) {
      if (
        buffer[offset] !== 0x50 ||
        buffer[offset + 1] !== 0x4b ||
        buffer[offset + 2] !== 0x03 ||
        buffer[offset + 3] !== 0x04
      ) {
        offset++;
        continue;
      }

      const compressionMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const fileNameLength = buffer.readUInt16LE(offset + 26);
      const extraLength = buffer.readUInt16LE(offset + 28);

      const nameStart = offset + 30;
      const nameEnd = nameStart + fileNameLength;
      const fileName = buffer.toString("utf-8", nameStart, nameEnd);
      const dataStart = nameEnd + extraLength;
      const dataEnd =
        compressedSize > 0 ? dataStart + compressedSize : buffer.length;

      if (fileName === "word/document.xml" && compressedSize > 0) {
        const compressedData = buffer.subarray(dataStart, dataEnd);
        let xml = "";
        if (compressionMethod === 0) {
          xml = compressedData.toString("utf-8");
        } else if (compressionMethod === 8) {
          xml = zlib.inflateRawSync(compressedData).toString("utf-8");
        }

        if (xml) {
          const text = xml
            .replace(/<w:p[^>]*>/g, "\n")
            .replace(/<w:tab[^>]*\/>/g, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/\s+\n/g, "\n")
            .replace(/[ \t]{2,}/g, " ")
            .trim();
          chunks.push(text);
        }
      }

      offset = Math.max(offset + 30, dataEnd);
    }

    return chunks.join("\n").trim();
  } catch {
    return "";
  }
}

export function extractTextPreviewFromBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): string {
  const lower = fileName.toLowerCase();
  if (
    mimeType.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv")
  ) {
    return buffer.toString("utf-8").slice(0, 15000);
  }

  if (
    lower.endsWith(".docx") ||
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const docxText = extractDocxXmlText(buffer);
    if (docxText) return docxText.slice(0, 15000);
  }

  return "";
}

function normalizeVerdict(raw: string, score: number): AiVerdict {
  const lower = (raw || "").toLowerCase();
  if (lower.includes("strong")) return "Strong Fit";
  if (lower.includes("good")) return "Good Fit";
  if (lower.includes("potential")) return "Potential Fit";
  if (lower.includes("not")) return "Not a Fit";

  if (score >= 80) return "Strong Fit";
  if (score >= 65) return "Good Fit";
  if (score >= 45) return "Potential Fit";
  return "Not a Fit";
}

export async function judgeCvWithGemini(params: {
  candidateName: string;
  candidateEmail: string;
  yearsExperience: number;
  currentTitle?: string;
  coverNote?: string;
  job: Pick<
    JobPosting,
    "title" | "department" | "experience_level" | "required_skills" | "description"
  >;
  cvBuffer?: Buffer;
  cvFileName: string;
  cvMimeType: string;
  extractedText?: string;
}): Promise<{ judgment?: GeminiJudgment; extractedText?: string; error?: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      error:
        "GEMINI_API_KEY is not configured in .env.local. Add your Gemini API key to enable automatic CV evaluation.",
    };
  }

  const textFromBuffer =
    params.extractedText ||
    (params.cvBuffer
      ? extractTextPreviewFromBuffer(
          params.cvBuffer,
          params.cvFileName,
          params.cvMimeType
        )
      : "");

  const isPdf =
    params.cvMimeType === "application/pdf" ||
    params.cvFileName.toLowerCase().endsWith(".pdf");
  const isImage = params.cvMimeType.startsWith("image/");

  const promptText = `You are an expert Senior Technical Recruiter and AI HR Evaluator.
Evaluate the following candidate's CV against the target job posting and return ONLY valid JSON matching the exact schema below.

--- TARGET JOB POSTING ---
Title: ${params.job.title}
Department: ${params.job.department}
Experience Level: ${params.job.experience_level}
Required Skills: ${(params.job.required_skills || []).join(", ") || "Not specified"}
Job Description:
${params.job.description}

--- CANDIDATE SUBMISSION ---
Name: ${params.candidateName}
Email: ${params.candidateEmail}
Self-reported Experience: ${params.yearsExperience} years
Current Role: ${params.currentTitle || "Not provided"}
Cover Note: ${params.coverNote || "None"}
CV File Name: ${params.cvFileName}

${
  textFromBuffer
    ? `--- EXTRACTED CV TEXT ---\n${textFromBuffer}\n`
    : isPdf || isImage
    ? "The candidate's CV document is attached directly in this prompt."
    : "No text could be extracted from the binary file; evaluate based on candidate submission details and note the file format limitation."
}

Return a JSON object with this exact structure:
{
  "score": <integer from 0 to 100 representing overall job fit>,
  "verdict": "<exactly one of: Strong Fit | Good Fit | Potential Fit | Not a Fit>",
  "summary": "<2-3 sentence concise executive HR assessment>",
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "weaknesses": ["<gap or concern 1>", "<gap or concern 2>"],
  "extracted_skills": ["<skill 1>", "<skill 2>", "<skill 3>"],
  "recommended_role": "<best matching role title for this candidate>",
  "experience_years_detected": <number>
}`;

  const parts: Array<Record<string, any>> = [{ text: promptText }];
  if (params.cvBuffer && (isPdf || isImage)) {
    parts.push({
      inlineData: {
        mimeType: isPdf ? "application/pdf" : params.cvMimeType,
        data: params.cvBuffer.toString("base64"),
      },
    });
  }

  const candidateModels = getGeminiCandidateModels();

  let lastError = "";
  for (const model of candidateModels) {
    const cleanModel = model.replace(/^models\//, "");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1200,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!res.ok) {
        lastError = `Model ${cleanModel} (${res.status}): ${await res.text()}`;
        continue;
      }

      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const cleanedJson = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      const parsed = JSON.parse(cleanedJson);
      const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));

      const judgment: GeminiJudgment = {
        score,
        verdict: normalizeVerdict(parsed.verdict, score),
        summary: String(parsed.summary || "Evaluation completed."),
        strengths: Array.isArray(parsed.strengths)
          ? parsed.strengths.map(String).slice(0, 6)
          : [],
        weaknesses: Array.isArray(parsed.weaknesses)
          ? parsed.weaknesses.map(String).slice(0, 6)
          : [],
        extracted_skills: Array.isArray(parsed.extracted_skills)
          ? parsed.extracted_skills.map(String).slice(0, 12)
          : [],
        recommended_role: String(parsed.recommended_role || params.job.title),
        experience_years_detected: Number(parsed.experience_years_detected) || params.yearsExperience || 0,
        model_used: cleanModel,
      };

      return { judgment, extractedText: textFromBuffer };
    } catch (err: any) {
      lastError = `${cleanModel}: ${err.message}`;
    }
  }

  return {
    extractedText: textFromBuffer,
    error: lastError || "Failed to evaluate CV with Gemini AI.",
  };
}

export async function checkGeminiConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  model: string;
  error?: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

  if (!apiKey) {
    return {
      configured: false,
      connected: false,
      model,
      error: "GEMINI_API_KEY is not set in .env.local",
    };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
      { cache: "no-store" }
    );
    if (!res.ok) {
      return {
        configured: true,
        connected: false,
        model,
        error: `Gemini API returned ${res.status}`,
      };
    }
    return { configured: true, connected: true, model };
  } catch (err: any) {
    return {
      configured: true,
      connected: false,
      model,
      error: err.message,
    };
  }
}
