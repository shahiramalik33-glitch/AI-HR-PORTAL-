"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import ApplyForm from "@/components/hr/ApplyForm";
import { JobPosting } from "@/types/hr.types";
import { integralCF } from "@/styles/fonts";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Briefcase,
  MapPin,
  Clock,
  DollarSign,
  Loader2,
  Sparkles,
} from "lucide-react";

function ApplyPageInner() {
  const searchParams = useSearchParams();
  const jobIdParam = searchParams.get("jobId");
  const initialJobId = jobIdParam ? Number(jobIdParam) : null;

  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((d) => setJobs(d.jobs || []))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, []);

  const highlightedJob =
    jobs.find((j) => j.id === initialJobId) || jobs[0] || null;

  return (
    <main className="max-w-frame mx-auto px-4 xl:px-0 py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-black mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Open Positions
      </Link>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <ApplyForm initialJobId={initialJobId} jobs={jobs} />
          </div>

          <aside className="lg:col-span-5 space-y-5">
            {highlightedJob && (
              <div className="bg-[#F2F0F1] rounded-3xl p-6 sm:p-8 border border-black/5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black text-white text-[11px] font-semibold mb-4">
                  <Briefcase className="w-3 h-3" />
                  {highlightedJob.department}
                </div>
                <h3
                  className={cn(
                    "text-xl sm:text-2xl font-bold mb-3",
                    integralCF.className
                  )}
                >
                  {highlightedJob.title}
                </h3>
                <div className="flex flex-wrap gap-3 text-xs text-neutral-600 mb-4">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {highlightedJob.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {highlightedJob.employment_type}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" />
                    {highlightedJob.salary_range}
                  </span>
                </div>
                <p className="text-sm text-neutral-700 leading-relaxed mb-5">
                  {highlightedJob.description}
                </p>
                {highlightedJob.required_skills?.length > 0 && (
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                      Key Skills Evaluated by AI
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {highlightedJob.required_skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-3 py-1 rounded-full bg-white text-xs font-medium text-neutral-800 border border-neutral-200"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white rounded-3xl p-6 border border-neutral-200 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="w-4 h-4 text-purple-600" />
                Automated Hiring Pipeline
              </div>
              <ul className="text-xs text-neutral-600 space-y-2 leading-relaxed">
                <li>
                  • <strong>Supabase Candidate Profile:</strong> Your application
                  metadata is saved instantly for our HR team.
                </li>
                <li>
                  • <strong>Google Drive CV Archive:</strong> Your resume is
                  stored securely in our HR Google Drive folder.
                </li>
                <li>
                  • <strong>Gemini AI CV Judgment:</strong> Our Gemini AI model
                  scores job fit (0–100), highlights strengths, and flags skill
                  matches.
                </li>
              </ul>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}

export default function ApplyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
        </div>
      }
    >
      <ApplyPageInner />
    </Suspense>
  );
}
