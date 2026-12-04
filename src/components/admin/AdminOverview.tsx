"use client";

import React from "react";
import { CandidateApplication, JobPosting } from "@/types/hr.types";
import { cn } from "@/lib/utils";
import {
  getHrStatusStyle,
  getInitials,
  getScoreColor,
} from "./ScoreGauge";
import {
  Users,
  Sparkles,
  Award,
  HardDrive,
  Briefcase,
  ArrowUpRight,
  Database,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from "lucide-react";

interface AdminOverviewProps {
  candidates: CandidateApplication[];
  jobs: JobPosting[];
  integrations: {
    supabase: { tablesReady: boolean; projectId: string };
    googleDrive: { connected: boolean; fileCount: number; folderId: string };
    gemini: { connected: boolean; model: string };
  } | null;
  onReviewCandidate: (c: CandidateApplication) => void;
  onNavigateTab: (tab: "candidates" | "jobs" | "integrations") => void;
}

export default function AdminOverview({
  candidates,
  jobs,
  integrations,
  onReviewCandidate,
  onNavigateTab,
}: AdminOverviewProps) {
  const scored = candidates.filter((c) => typeof c.ai_score === "number");
  const avgScore = scored.length
    ? Math.round(
        scored.reduce((sum, c) => sum + (c.ai_score || 0), 0) / scored.length
      )
    : 0;
  const strongFits = candidates.filter((c) => (c.ai_score ?? 0) >= 75);
  const driveSynced = candidates.filter(
    (c) => c.cv_storage_status === "uploaded" || !!c.cv_drive_file_id
  );
  const openJobs = jobs.filter((j) => j.status === "open");

  // Funnel stages
  const stages = [
    {
      key: "pending",
      label: "New / Pending",
      color: "bg-neutral-700",
      count: candidates.filter((c) => c.hr_status === "pending").length,
    },
    {
      key: "shortlisted",
      label: "Shortlisted",
      color: "bg-blue-600",
      count: candidates.filter((c) => c.hr_status === "shortlisted").length,
    },
    {
      key: "interview",
      label: "Interview Stage",
      color: "bg-violet-600",
      count: candidates.filter((c) => c.hr_status === "interview").length,
    },
    {
      key: "hired",
      label: "Hired",
      color: "bg-emerald-600",
      count: candidates.filter((c) => c.hr_status === "hired").length,
    },
    {
      key: "rejected",
      label: "Rejected",
      color: "bg-rose-500",
      count: candidates.filter((c) => c.hr_status === "rejected").length,
    },
  ];

  // Gemini Score Distribution
  const scoreBuckets = [
    {
      label: "Strong Fit (80–100)",
      color: "bg-emerald-500",
      count: scored.filter((c) => (c.ai_score ?? 0) >= 80).length,
    },
    {
      label: "Good Fit (65–79)",
      color: "bg-blue-500",
      count: scored.filter(
        (c) => (c.ai_score ?? 0) >= 65 && (c.ai_score ?? 0) < 80
      ).length,
    },
    {
      label: "Potential Fit (45–64)",
      color: "bg-amber-500",
      count: scored.filter(
        (c) => (c.ai_score ?? 0) >= 45 && (c.ai_score ?? 0) < 65
      ).length,
    },
    {
      label: "Low Fit (<45)",
      color: "bg-rose-500",
      count: scored.filter((c) => (c.ai_score ?? 0) < 45).length,
    },
  ];

  const maxBucket = Math.max(1, ...scoreBuckets.map((b) => b.count));

  // Top AI-ranked candidates
  const topCandidates = [...candidates]
    .sort((a, b) => (b.ai_score ?? -1) - (a.ai_score ?? -1))
    .slice(0, 5);

  // Per-job breakdown
  const roleStats = jobs.map((job) => {
    const matched = candidates.filter(
      (c) => c.job_id === job.id || c.job_title === job.title
    );
    const matchedScored = matched.filter((c) => typeof c.ai_score === "number");
    const roleAvg = matchedScored.length
      ? Math.round(
          matchedScored.reduce((s, c) => s + (c.ai_score || 0), 0) /
            matchedScored.length
        )
      : null;
    return {
      ...job,
      applicantCount: matched.length,
      avgScore: roleAvg,
    };
  });

  return (
    <div className="space-y-6">
      {/* Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">
              Total Applicants
            </span>
            <div className="w-8 h-8 rounded-xl bg-neutral-100 flex items-center justify-center">
              <Users className="w-4 h-4 text-neutral-800" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-neutral-900">
              {candidates.length}
            </span>
            <span className="text-[11px] text-neutral-500">in Supabase</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">
              Avg Gemini AI Score
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-purple-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-neutral-900">
              {scored.length ? avgScore : "—"}
            </span>
            <span className="text-[11px] text-neutral-500">
              / 100 ({scored.length} judged)
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">
              High-Fit Talent (75+)
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Award className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-neutral-900">
              {strongFits.length}
            </span>
            <span className="text-[11px] text-emerald-700 font-medium">
              {candidates.length
                ? `${Math.round((strongFits.length / candidates.length) * 100)}% pass rate`
                : "0%"}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">
              Drive CV Vault
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center">
              <HardDrive className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-neutral-900">
              {driveSynced.length}
            </span>
            <span className="text-[11px] text-neutral-500">
              of {candidates.length} synced
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-xs sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">
              Active Openings
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-neutral-900">
              {openJobs.length}
            </span>
            <span className="text-[11px] text-neutral-500">
              {jobs.length} total roles
            </span>
          </div>
        </div>
      </div>

      {/* Infrastructure Health Strip */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs font-semibold text-neutral-700 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-neutral-500" />
          Live Infrastructure Telemetry
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-50 border border-neutral-200">
            <Database className="w-3.5 h-3.5 text-emerald-600" />
            Supabase:
            <strong
              className={
                integrations?.supabase.tablesReady
                  ? "text-emerald-700"
                  : "text-amber-700"
              }
            >
              {integrations?.supabase.tablesReady ? "Connected" : "Checking"}
            </strong>
          </span>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-50 border border-neutral-200">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            Gemini AI:
            <strong
              className={
                integrations?.gemini.connected
                  ? "text-emerald-700"
                  : "text-amber-700"
              }
            >
              {integrations?.gemini.connected
                ? integrations.gemini.model
                : "Not Ready"}
            </strong>
          </span>

          <button
            type="button"
            onClick={() => onNavigateTab("integrations")}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-50 border border-neutral-200 hover:bg-neutral-100 transition-colors"
          >
            {integrations?.googleDrive.connected ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            )}
            Google Drive:
            <strong
              className={
                integrations?.googleDrive.connected
                  ? "text-emerald-700"
                  : "text-rose-700"
              }
            >
              {integrations?.googleDrive.connected
                ? `${integrations.googleDrive.fileCount} files`
                : "Needs OAuth Token"}
            </strong>
          </button>
        </div>
      </div>

      {/* Analytics Row: Pipeline Funnel + AI Score Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200/80 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">
                Hiring Pipeline Funnel
              </h3>
              <p className="text-xs text-neutral-500">
                Candidate progression across HR decision stages
              </p>
            </div>
            <button
              onClick={() => onNavigateTab("candidates")}
              className="text-xs font-semibold text-neutral-700 hover:text-black inline-flex items-center gap-1"
            >
              Open Pipeline <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3.5">
            {stages.map((st) => {
              const pct = candidates.length
                ? Math.round((st.count / candidates.length) * 100)
                : 0;
              return (
                <div key={st.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-700">
                      {st.label}
                    </span>
                    <span className="font-bold text-neutral-900">
                      {st.count}{" "}
                      <span className="text-neutral-400 font-normal">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        st.color
                      )}
                      style={{ width: `${Math.max(st.count > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-neutral-200/80 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">
                Gemini AI Score Distribution
              </h3>
              <p className="text-xs text-neutral-500">
                Automated CV fit scoring across all evaluated applicants
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 text-[11px] font-semibold">
              {scored.length} Evaluated
            </span>
          </div>

          <div className="space-y-3.5">
            {scoreBuckets.map((bucket) => {
              const barWidth = Math.round((bucket.count / maxBucket) * 100);
              return (
                <div key={bucket.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-700">
                      {bucket.label}
                    </span>
                    <span className="font-bold text-neutral-900">
                      {bucket.count} candidate{bucket.count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        bucket.color
                      )}
                      style={{
                        width: `${Math.max(bucket.count > 0 ? 8 : 0, barWidth)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Ranked Talent + Open Roles Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200/80 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">
                Top AI-Ranked Candidates
              </h3>
              <p className="text-xs text-neutral-500">
                Highest Gemini AI compatibility scores ready for review
              </p>
            </div>
            <button
              onClick={() => onNavigateTab("candidates")}
              className="text-xs font-semibold text-neutral-700 hover:text-black inline-flex items-center gap-1"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topCandidates.length === 0 ? (
            <p className="text-xs text-neutral-500 py-10 text-center bg-neutral-50 rounded-xl">
              No candidate applications recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {topCandidates.map((c) => {
                const scoreTheme = getScoreColor(c.ai_score);
                return (
                  <div
                    key={c.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {getInitials(c.full_name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-900 truncate">
                          {c.full_name}
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate">
                          {c.job_title} · {c.years_experience || 0} yrs
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-full text-[11px] font-bold border",
                          scoreTheme.bg
                        )}
                      >
                        {c.ai_score !== null ? `${c.ai_score}/100` : "Pending"}
                      </span>
                      <span
                        className={cn(
                          "hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                          getHrStatusStyle(c.hr_status)
                        )}
                      >
                        {c.hr_status}
                      </span>
                      <button
                        onClick={() => onReviewCandidate(c)}
                        className="px-3 py-1 rounded-lg bg-neutral-100 hover:bg-black hover:text-white text-xs font-semibold transition-colors"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200/80 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">
                Active Requisitions
              </h3>
              <p className="text-xs text-neutral-500">
                Applicant volume &amp; average fit by role
              </p>
            </div>
            <button
              onClick={() => onNavigateTab("jobs")}
              className="text-xs font-semibold text-neutral-700 hover:text-black inline-flex items-center gap-1"
            >
              Manage <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {roleStats.slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/70 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-neutral-900 truncate">
                    {r.title}
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    {r.department} · {r.location}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-neutral-900">
                    {r.applicantCount} applied
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    {r.avgScore !== null ? `Avg ${r.avgScore}/100` : "No scores"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
