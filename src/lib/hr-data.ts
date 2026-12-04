import { supabaseAdmin } from "@/lib/supabase/admin";
import { CandidateApplication, JobPosting } from "@/types/hr.types";

export const DEFAULT_SEED_JOBS: Omit<JobPosting, "id" | "created_at" | "updated_at">[] = [
  {
    title: "Senior Full-Stack Engineer (Next.js & AI)",
    department: "Engineering",
    location: "Remote / Hybrid",
    employment_type: "Full-time",
    salary_range: "$110k - $145k",
    experience_level: "Senior (4+ yrs)",
    required_skills: ["Next.js", "TypeScript", "React", "Supabase", "PostgreSQL", "LLM APIs"],
    description:
      "Lead architecture and delivery of AI-powered customer and internal platforms using Next.js App Router, TypeScript, PostgreSQL/Supabase, and Gemini AI integrations.",
    status: "open",
  },
  {
    title: "AI / Machine Learning Engineer",
    department: "AI & Data",
    location: "Remote",
    employment_type: "Full-time",
    salary_range: "$120k - $160k",
    experience_level: "Mid-Senior (3+ yrs)",
    required_skills: ["Python", "Gemini API", "RAG", "Prompt Engineering", "Evaluation", "Vector DB"],
    description:
      "Design, benchmark, and deploy production LLM workflows, document intelligence pipelines, and automated evaluation systems.",
    status: "open",
  },
  {
    title: "Product Designer (UI/UX)",
    department: "Design",
    location: "Hybrid",
    employment_type: "Full-time",
    salary_range: "$85k - $115k",
    experience_level: "Mid-Level (2+ yrs)",
    required_skills: ["Figma", "Design Systems", "Prototyping", "User Research", "Tailwind CSS"],
    description:
      "Craft intuitive, high-conversion interfaces for enterprise HR workflows and AI-assisted recruitment dashboards.",
    status: "open",
  },
  {
    title: "Technical Recruiter & Talent Partner",
    department: "People & HR",
    location: "Remote",
    employment_type: "Full-time",
    salary_range: "$70k - $95k",
    experience_level: "Mid-Level (2+ yrs)",
    required_skills: ["Technical Screening", "ATS", "Sourcing", "Stakeholder Management", "HR Analytics"],
    description:
      "Partner with engineering and product leaders to screen candidates, coordinate interviews, and improve hiring velocity using AI-assisted CV insights.",
    status: "open",
  },
];

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || "");
  const code = String(error?.code || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("Could not find the table") ||
    msg.includes("does not exist")
  );
}

export async function getJobs(onlyOpen = false): Promise<{
  jobs: JobPosting[];
  source: "supabase" | "fallback";
  schemaMissing: boolean;
}> {
  try {
    let query = supabaseAdmin
      .from("jobs")
      .select("*")
      .order("created_at", { ascending: false });

    if (onlyOpen) {
      query = query.eq("status", "open");
    }

    const { data, error } = await query;
    if (error) {
      const missing = isMissingTableError(error);
      return {
        jobs: DEFAULT_SEED_JOBS.map((j, idx) => ({ ...j, id: idx + 1 })),
        source: "fallback",
        schemaMissing: missing,
      };
    }

    if (!data || data.length === 0) {
      return {
        jobs: [],
        source: "supabase",
        schemaMissing: false,
      };
    }

    return {
      jobs: data as JobPosting[],
      source: "supabase",
      schemaMissing: false,
    };
  } catch {
    return {
      jobs: DEFAULT_SEED_JOBS.map((j, idx) => ({ ...j, id: idx + 1 })),
      source: "fallback",
      schemaMissing: true,
    };
  }
}

export async function getCandidates(): Promise<{
  candidates: CandidateApplication[];
  schemaMissing: boolean;
  error?: string;
}> {
  try {
    const { data, error } = await supabaseAdmin
      .from("candidates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return {
        candidates: [],
        schemaMissing: isMissingTableError(error),
        error: error.message,
      };
    }

    return {
      candidates: (data || []) as CandidateApplication[],
      schemaMissing: false,
    };
  } catch (err: any) {
    return {
      candidates: [],
      schemaMissing: true,
      error: err.message,
    };
  }
}

export async function seedDefaultJobs(): Promise<{
  success: boolean;
  inserted: number;
  error?: string;
}> {
  const { data: existing, error: readErr } = await supabaseAdmin
    .from("jobs")
    .select("id")
    .limit(1);

  if (readErr) {
    return { success: false, inserted: 0, error: readErr.message };
  }

  if (existing && existing.length > 0) {
    return { success: true, inserted: 0 };
  }

  const { data, error } = await supabaseAdmin
    .from("jobs")
    .insert(DEFAULT_SEED_JOBS)
    .select("id");

  if (error) {
    return { success: false, inserted: 0, error: error.message };
  }

  return { success: true, inserted: data?.length || DEFAULT_SEED_JOBS.length };
}
