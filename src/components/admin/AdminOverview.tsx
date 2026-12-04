"use client";

import React, { useState } from "react";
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
  Loader2,
  Send,
  Brain,
} from "lucide-react";

interface AiBriefData {
  headline?: string;
  top_picks?: { id: number; name: string; role: string; reason: string }[];
  skill_gaps?: string[];
  next_actions?: string[];
}

interface AdminOverviewProps {
  candidates: CandidateApplication[];
  jobs: JobPosting[];
  accessToken?: string;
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
  accessToken,
  integrations,
  onReviewCandidate,
  onNavigateTab,
}: AdminOverviewProps) {
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefData, setBriefData] = useState<AiBriefData | null>(null);
  const [briefError, setBriefError] = useState<string | null>(null);

  const [copilotQuery, setCopilotQuery] = useState("");
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryResult, setQueryResult] = useState<{
    answer: string;
    matchedCandidateIds: number[];
  } | null>(null);

  const handleGenerateBrief = async () => {
    if (!accessToken) return;
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await fetch("/api/admin/ai-insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ mode: "brief" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate brief");
      setBriefData(json.data);
    } catch (err: any) {
      setBriefError(err.message);
    } finally {
      setBriefLoading(false);
    }
  };

  const handleAskCopilot = async (preset?: string) => {
    const q = (preset || copilotQuery).trim();
    if (!q || !accessToken) return;
    setCopilotQuery(q);
    setQueryLoading(true);
    setBriefError(null);
    try {
      const res = await fetch("/api/admin/ai-insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ mode: "query", question: q }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Query failed");
      setQueryResult({
        answer: json.data?.answer || "No answer returned.",
        matchedCandidateIds: json.data?.matchedCandidateIds || [],
      });
    } catch (err: any) {
      setBriefError(err.message);
    } finally {
      setQueryLoading(false);
    }
  };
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

      {/* Smart AI Talent Copilot & Skills Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-800 text-white rounded-2xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-300 mb-1">
                <Brain className="w-3.5 h-3.5" />
                Gemini AI Talent Copilot
              </div>
              <h3 className="text-base font-bold">
                Smart Hiring Intelligence &amp; Natural-Language Search
              </h3>
            </div>
            <button
              type="button"
              onClick={handleGenerateBrief}
              disabled={briefLoading || candidates.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs font-bold transition-colors disabled:opacity-50 shrink-0"
            >
              {briefLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              )}
              {briefLoading ? "Analyzing..." : "Generate AI Hiring Brief"}
            </button>
          </div>

          {/* Natural-Language Query Bar */}
          <div className="space-y-2">
            <div className="relative flex items-center">
              <input
                type="text"
                value={copilotQuery}
                onChange={(e) => setCopilotQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAskCopilot();
                }}
                placeholder='Ask AI anything: e.g. "Who is our best fit candidate?" or "Compare top applicants"'
                className="w-full bg-white/10 border border-white/15 text-white placeholder-neutral-400 text-xs pl-4 pr-11 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
              <button
                type="button"
                onClick={() => handleAskCopilot()}
                disabled={queryLoading || !copilotQuery.trim()}
                className="absolute right-1.5 p-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-40"
              >
                {queryLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Who should we interview first?",
                "Summarize candidate skill gaps",
                "List shortlisted or high-scoring talent",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAskCopilot(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-neutral-200 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {briefError && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/30 text-xs text-rose-200">
              {briefError}
            </div>
          )}

          {queryResult && (
            <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-2.5 text-xs">
              <div className="font-bold text-purple-300">Copilot Answer</div>
              <p className="text-neutral-100 leading-relaxed">
                {queryResult.answer}
              </p>
              {queryResult.matchedCandidateIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {queryResult.matchedCandidateIds.map((cid) => {
                    const matched = candidates.find((c) => c.id === cid);
                    if (!matched) return null;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onReviewCandidate(matched)}
                        className="px-2.5 py-1 rounded-lg bg-white text-black font-semibold hover:bg-purple-100"
                      >
                        Inspect {matched.full_name} ({matched.ai_score ?? "—"})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {briefData && (
            <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-3 text-xs">
              {briefData.headline && (
                <p className="font-semibold text-white">{briefData.headline}</p>
              )}
              {briefData.top_picks && briefData.top_picks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-purple-300 font-bold">
                    Recommended Interviews
                  </div>
                  {briefData.top_picks.map((pick) => {
                    const matched = candidates.find((c) => c.id === pick.id);
                    return (
                      <div
                        key={pick.id}
                        className="flex items-center justify-between gap-2 bg-black/30 rounded-lg p-2.5"
                      >
                        <div>
                          <span className="font-bold text-white">
                            {pick.name}
                          </span>{" "}
                          <span className="text-neutral-400">
                            ({pick.role})
                          </span>
                          <div className="text-[11px] text-neutral-300">
                            {pick.reason}
                          </div>
                        </div>
                        {matched && (
                          <button
                            type="button"
                            onClick={() => onReviewCandidate(matched)}
                            className="px-2.5 py-1 rounded-md bg-white text-black font-semibold shrink-0"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {briefData.next_actions && briefData.next_actions.length > 0 && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-emerald-300 font-bold mb-1">
                    Recommended Actions
                  </div>
                  <ul className="space-y-1 text-neutral-200">
                    {briefData.next_actions.map((a, idx) => (
                      <li key={idx}>• {a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top Extracted Candidate Skills */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-neutral-200/80 p-6">
          <h3 className="text-sm font-bold text-neutral-900">
            Talent Skill Supply
          </h3>
          <p className="text-xs text-neutral-500 mb-4">
            Most frequent skills extracted by Gemini AI across CVs
          </p>

          {(() => {
            const counts = new Map<string, number>();
            candidates.forEach((c) =>
              (c.ai_skills || []).forEach((s) => {
                const key = s.trim();
                if (key) counts.set(key, (counts.get(key) || 0) + 1);
              })
            );
            const topSkills = Array.from(counts.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 10);

            if (topSkills.length === 0) {
              return (
                <p className="text-xs text-neutral-500 py-8 text-center bg-neutral-50 rounded-xl">
                  Skills will appear as CVs are evaluated by Gemini AI.
                </p>
              );
            }

            return (
              <div className="flex flex-wrap gap-2">
                {topSkills.map(([skill, count]) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs font-medium text-neutral-800"
                  >
                    {skill}
                    <span className="px-1.5 py-0.5 rounded-md bg-neutral-900 text-white text-[10px] font-bold">
                      {count}
                    </span>
                  </span>
                ))}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
