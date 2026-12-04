-- Supabase SQL Schema for AI HR Portal (Jobs & Candidates)
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/rvttsvvttibefirbzqrr/sql/new

-- 1. Create Jobs Table
CREATE TABLE IF NOT EXISTS public.jobs (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Engineering',
  location TEXT NOT NULL DEFAULT 'Remote',
  employment_type TEXT NOT NULL DEFAULT 'Full-time',
  salary_range TEXT DEFAULT 'Competitive',
  experience_level TEXT DEFAULT 'Mid-Senior',
  required_skills TEXT[] DEFAULT '{}',
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'draft')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on jobs" ON public.jobs;
CREATE POLICY "Allow public read on jobs" ON public.jobs
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow manage on jobs" ON public.jobs;
CREATE POLICY "Allow manage on jobs" ON public.jobs
  FOR ALL USING (true);

-- 2. Create Candidates Table
CREATE TABLE IF NOT EXISTS public.candidates (
  id BIGSERIAL PRIMARY KEY,
  job_id BIGINT REFERENCES public.jobs(id) ON DELETE SET NULL,
  job_title TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  portfolio_url TEXT DEFAULT '',
  years_experience NUMERIC DEFAULT 0,
  current_title TEXT DEFAULT '',
  cover_note TEXT DEFAULT '',
  -- Google Drive CV storage metadata
  cv_file_name TEXT NOT NULL,
  cv_mime_type TEXT DEFAULT 'application/pdf',
  cv_file_size BIGINT DEFAULT 0,
  cv_drive_file_id TEXT,
  cv_drive_url TEXT,
  cv_storage_status TEXT NOT NULL DEFAULT 'pending',
  cv_storage_error TEXT,
  cv_extracted_text TEXT,
  -- Gemini AI CV Judgment
  ai_score INTEGER,
  ai_verdict TEXT,
  ai_summary TEXT,
  ai_strengths TEXT[] DEFAULT '{}',
  ai_weaknesses TEXT[] DEFAULT '{}',
  ai_skills TEXT[] DEFAULT '{}',
  ai_recommended_role TEXT,
  ai_model_used TEXT,
  ai_judged_at TIMESTAMPTZ,
  ai_status TEXT NOT NULL DEFAULT 'pending',
  ai_error TEXT,
  -- HR Pipeline Status
  hr_status TEXT NOT NULL DEFAULT 'pending' CHECK (hr_status IN ('pending', 'shortlisted', 'interview', 'rejected', 'hired')),
  hr_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidates_job_id ON public.candidates(job_id);
CREATE INDEX IF NOT EXISTS idx_candidates_hr_status ON public.candidates(hr_status);
CREATE INDEX IF NOT EXISTS idx_candidates_ai_score ON public.candidates(ai_score DESC);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at ON public.candidates(created_at DESC);

ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert on candidates" ON public.candidates;
CREATE POLICY "Allow public insert on candidates" ON public.candidates
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow read on candidates" ON public.candidates;
CREATE POLICY "Allow read on candidates" ON public.candidates
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow manage on candidates" ON public.candidates;
CREATE POLICY "Allow manage on candidates" ON public.candidates
  FOR ALL USING (true);
