"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { JobPosting } from "@/types/hr.types";
import { integralCF } from "@/styles/fonts";
import { cn } from "@/lib/utils";
import {
  Briefcase,
  MapPin,
  Clock,
  DollarSign,
  Sparkles,
  HardDrive,
  Database,
  ArrowRight,
  Search,
  ShieldCheck,
  CheckCircle2,
  Loader2,
} from "lucide-react";

export default function HomePage() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");

  useEffect(() => {
    fetch("/api/jobs")
      .then((res) => res.json())
      .then((data) => {
        setJobs(data.jobs || []);
      })
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, []);

  const departments = [
    "All",
    ...Array.from(new Set(jobs.map((j) => j.department).filter(Boolean))),
  ];

  const filteredJobs = jobs.filter((job) => {
    const matchesDept =
      departmentFilter === "All" || job.department === departmentFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      job.title.toLowerCase().includes(q) ||
      job.department.toLowerCase().includes(q) ||
      job.description.toLowerCase().includes(q) ||
      (job.required_skills || []).some((s) => s.toLowerCase().includes(q));
    return matchesDept && matchesSearch;
  });

  return (
    <main>
      {/* Hero Section */}
      <header className="bg-[#F2F0F1] pt-12 pb-16 md:py-20 px-4">
        <div className="max-w-frame mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black text-white text-xs font-semibold mb-5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              AI-Powered Recruitment & Talent Portal
            </div>

            <h1
              className={cn(
                integralCF.className,
                "text-4xl sm:text-5xl lg:text-[58px] lg:leading-[60px] mb-5"
              )}
            >
              FIND YOUR NEXT ROLE. SCREENED BY GEMINI AI.
            </h1>

            <p className="text-black/65 text-sm sm:text-base max-w-xl mb-8 leading-relaxed">
              Apply to open engineering, AI, product, and HR positions in seconds.
              Every CV is securely archived in <strong>Google Drive</strong>,
              candidate profiles are tracked in <strong>Supabase</strong>, and{" "}
              <strong>Gemini AI</strong> delivers instant skill & fit evaluation
              for our hiring team.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-10">
              <a
                href="#open-roles"
                className="inline-flex items-center gap-2 bg-black hover:bg-neutral-800 text-white px-8 py-3.5 rounded-full text-sm font-semibold transition-colors"
              >
                Browse Open Roles
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                href="/apply"
                className="inline-flex items-center gap-2 bg-white hover:bg-neutral-100 text-black border border-black/15 px-7 py-3.5 rounded-full text-sm font-semibold transition-colors"
              >
                Submit CV Now
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-700 hover:text-black px-4 py-3"
              >
                <ShieldCheck className="w-4 h-4" />
                Admin HR Portal
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 max-w-lg pt-6 border-t border-black/10">
              <div>
                <div className="text-2xl sm:text-3xl font-bold">
                  {jobs.length || 4}+
                </div>
                <div className="text-xs text-black/60">Open Positions</div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold">Gemini</div>
                <div className="text-xs text-black/60">AI CV Scoring</div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold">100%</div>
                <div className="text-xs text-black/60">Drive + Supabase Sync</div>
              </div>
            </div>
          </div>

          {/* Right Feature Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-black/10 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Live Hiring Architecture
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-green-50 text-green-700">
                  <CheckCircle2 className="w-3 h-3" /> Active
                </span>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Supabase Candidate DB</div>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Stores candidate profiles, job applications, HR pipeline
                      statuses, and AI evaluation scores.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <HardDrive className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Google Drive CV Vault</div>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Automatically uploads every applicant&apos;s PDF/DOCX CV
                      into the dedicated HR Drive folder.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Gemini AI CV Judge</div>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Reads the uploaded CV, benchmarks against role skills, and
                      generates a 0–100 fit score &amp; verdict.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Open Roles Section */}
      <section id="open-roles" className="max-w-frame mx-auto px-4 xl:px-0 py-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h2
              className={cn(
                integralCF.className,
                "text-3xl sm:text-4xl font-bold mb-2"
              )}
            >
              OPEN POSITIONS
            </h2>
            <p className="text-sm text-neutral-600">
              Select a role below to submit your application and get evaluated by Gemini AI.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roles or skills..."
                className="pl-10 pr-4 py-2.5 bg-neutral-100 rounded-full text-sm w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {departments.map((dept) => (
                <button
                  key={dept}
                  onClick={() => setDepartmentFilter(dept)}
                  className={cn(
                    "px-4 py-2 rounded-full text-xs font-semibold transition-colors",
                    departmentFilter === dept
                      ? "bg-black text-white"
                      : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                  )}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="text-center py-16 bg-neutral-50 rounded-3xl border border-neutral-200">
            <Briefcase className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
            <h3 className="text-base font-bold text-neutral-900">
              No matching open roles found
            </h3>
            <p className="text-xs text-neutral-500 mt-1 mb-4">
              You can still submit a general application and our AI HR team will review your CV.
            </p>
            <Link
              href="/apply"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-black text-white text-xs font-semibold"
            >
              Submit General Application <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                className="bg-white rounded-3xl border border-neutral-200 p-6 sm:p-7 flex flex-col justify-between hover:border-black/40 transition-all shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-3 py-1 rounded-full bg-neutral-100 text-neutral-800 text-xs font-semibold">
                      {job.department}
                    </span>
                    <span className="text-xs font-medium text-neutral-500">
                      {job.experience_level}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-neutral-900 mb-2">
                    {job.title}
                  </h3>

                  <div className="flex flex-wrap gap-3 text-xs text-neutral-600 mb-4">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {job.employment_type}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-neutral-900">
                      <DollarSign className="w-3.5 h-3.5" />
                      {job.salary_range}
                    </span>
                  </div>

                  <p className="text-sm text-neutral-600 leading-relaxed mb-5 line-clamp-3">
                    {job.description}
                  </p>

                  {job.required_skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-6">
                      {job.required_skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-full bg-neutral-50 border border-neutral-200 text-[11px] font-medium text-neutral-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-neutral-100 flex items-center justify-between">
                  <span className="text-[11px] text-neutral-500 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    AI Screening Enabled
                  </span>
                  <Link
                    href={`/apply?jobId=${job.id}`}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-semibold transition-colors"
                  >
                    Apply Now <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
