export type JobStatus = "open" | "closed" | "draft";

export type HrCandidateStatus =
  | "pending"
  | "shortlisted"
  | "interview"
  | "rejected"
  | "hired";

export type AiVerdict =
  | "Strong Fit"
  | "Good Fit"
  | "Potential Fit"
  | "Not a Fit";

export interface JobPosting {
  id: number;
  title: string;
  department: string;
  location: string;
  employment_type: string;
  salary_range: string;
  experience_level: string;
  required_skills: string[];
  description: string;
  status: JobStatus;
  created_at?: string;
  updated_at?: string;
}

export interface CandidateApplication {
  id: number;
  job_id: number | null;
  job_title: string;
  full_name: string;
  email: string;
  phone: string;
  linkedin_url: string;
  portfolio_url: string;
  years_experience: number;
  current_title: string;
  cover_note: string;
  cv_file_name: string;
  cv_mime_type: string;
  cv_file_size: number;
  cv_drive_file_id: string | null;
  cv_drive_url: string | null;
  cv_storage_status: "uploaded" | "pending" | "failed";
  cv_storage_error: string | null;
  cv_extracted_text: string | null;
  ai_score: number | null;
  ai_verdict: AiVerdict | string | null;
  ai_summary: string | null;
  ai_strengths: string[];
  ai_weaknesses: string[];
  ai_skills: string[];
  ai_recommended_role: string | null;
  ai_model_used: string | null;
  ai_judged_at: string | null;
  ai_status: "completed" | "pending" | "failed" | "skipped";
  ai_error: string | null;
  hr_status: HrCandidateStatus;
  hr_notes: string;
  created_at: string;
  updated_at?: string;
}

export interface GeminiJudgment {
  score: number;
  verdict: AiVerdict;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  extracted_skills: string[];
  recommended_role: string;
  experience_years_detected: number;
  model_used: string;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  webViewLink?: string;
  createdTime?: string;
}
