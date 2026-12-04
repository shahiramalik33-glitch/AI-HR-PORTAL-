"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CandidateApplication, HrCandidateStatus } from "@/types/hr.types";
import { cn } from "@/lib/utils";
import {
  getHrStatusStyle,
  getInitials,
  getScoreColor,
} from "./ScoreGauge";
import {
  Search,
  Users,
  Plus,
  FileText,
  ExternalLink,
  Sparkles,
  Loader2,
  LayoutList,
  Columns3,
  Download,
  Zap,
} from "lucide-react";

interface CandidatesPipelineProps {
  candidates: CandidateApplication[];
  isAdmin: boolean;
  judgingCandidateId: number | null;
  batchBusy?: boolean;
  onReview: (c: CandidateApplication) => void;
  onRejudge: (id: number) => void;
  onQuickStatusChange: (id: number, status: HrCandidateStatus) => void;
  onBatchJudgePending?: () => void;
  onBatchAutoShortlist?: () => void;
}

const KANBAN_COLUMNS: { status: HrCandidateStatus; title: string; dot: string }[] = [
  { status: "pending", title: "New / Pending", dot: "bg-neutral-500" },
  { status: "shortlisted", title: "Shortlisted", dot: "bg-blue-600" },
  { status: "interview", title: "Interview", dot: "bg-violet-600" },
  { status: "hired", title: "Hired", dot: "bg-emerald-600" },
  { status: "rejected", title: "Rejected", dot: "bg-rose-500" },
];

export default function CandidatesPipeline({
  candidates,
  isAdmin,
  judgingCandidateId,
  batchBusy = false,
  onReview,
  onRejudge,
  onQuickStatusChange,
  onBatchJudgePending,
  onBatchAutoShortlist,
}: CandidatesPipelineProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [jobFilter, setJobFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "score_desc">("score_desc");
  const [viewMode, setViewMode] = useState<"table" | "board">("table");

  const uniqueJobTitles = Array.from(
    new Set(candidates.map((c) => c.job_title).filter(Boolean))
  );

  const filtered = candidates
    .filter((c) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.job_title.toLowerCase().includes(q) ||
        (c.ai_skills || []).some((s) => s.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === "all" || c.hr_status === statusFilter;
      const matchesJob = jobFilter === "all" || c.job_title === jobFilter;
      return matchesQ && matchesStatus && matchesJob;
    })
    .sort((a, b) => {
      if (sortBy === "score_desc") {
        return (b.ai_score ?? -1) - (a.ai_score ?? -1);
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });

  const handleExportCsv = () => {
    const headers = [
      "ID",
      "Full Name",
      "Email",
      "Phone",
      "Job Title",
      "Experience (Yrs)",
      "Gemini Score",
      "AI Verdict",
      "HR Status",
      "Drive CV URL",
      "Applied Date",
    ];
    const escapeCell = (val: any) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = filtered.map((c) =>
      [
        c.id,
        c.full_name,
        c.email,
        c.phone,
        c.job_title,
        c.years_experience,
        c.ai_score ?? "",
        c.ai_verdict ?? "",
        c.hr_status,
        c.cv_drive_url ?? "",
        new Date(c.created_at).toISOString(),
      ]
        .map(escapeCell)
        .join(",")
    );

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `talent-ai-candidates-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-4">
      {/* Smart Triage Bar */}
      {isAdmin &&
        (candidates.some((c) => c.ai_score === null) ||
          candidates.some(
            (c) => c.hr_status === "pending" && (c.ai_score ?? 0) >= 75
          )) && (
          <div className="bg-purple-50/70 border border-purple-200/80 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-purple-950 font-medium">
              <Zap className="w-4 h-4 text-purple-600 shrink-0" />
              <span>
                <strong>Smart Triage:</strong>{" "}
                {candidates.filter((c) => c.ai_score === null).length} unjudged CV(s)
                {" · "}
                {
                  candidates.filter(
                    (c) => c.hr_status === "pending" && (c.ai_score ?? 0) >= 75
                  ).length
                }{" "}
                pending candidate(s) scored 75+
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {onBatchJudgePending &&
                candidates.some((c) => c.ai_score === null) && (
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={onBatchJudgePending}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {batchBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Auto-Judge Pending
                  </button>
                )}
              {onBatchAutoShortlist &&
                candidates.some(
                  (c) => c.hr_status === "pending" && (c.ai_score ?? 0) >= 75
                ) && (
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={onBatchAutoShortlist}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Auto-Shortlist 75+
                  </button>
                )}
            </div>
          </div>
        )}

      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 p-3.5 flex flex-col xl:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-2.5" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search candidate, email, role, or extracted skills..."
            className="w-full pl-10 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium"
          >
            <option value="all">All Roles</option>
            {uniqueJobTitles.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium"
          >
            <option value="all">All Stages</option>
            <option value="pending">Pending</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="interview">Interview</option>
            <option value="hired">Hired</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium"
          >
            <option value="score_desc">Highest AI Score</option>
            <option value="newest">Newest First</option>
          </select>

          {/* Table / Kanban Toggle */}
          <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors",
                viewMode === "table"
                  ? "bg-white text-black shadow-xs"
                  : "text-neutral-500 hover:text-black"
              )}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors",
                viewMode === "board"
                  ? "bg-white text-black shadow-xs"
                  : "text-neutral-500 hover:text-black"
              )}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Board
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-12 text-center">
          <Users className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-neutral-900">
            No matching candidates
          </h3>
          <p className="text-xs text-neutral-500 mt-1 mb-5">
            Adjust your filters or submit a candidate application via the Careers
            Portal.
          </p>
          <Link
            href="/apply"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-black text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            New Application
          </Link>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white rounded-2xl border border-neutral-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3.5 px-4">Candidate</th>
                  <th className="py-3.5 px-4">Role &amp; Applied</th>
                  <th className="py-3.5 px-4">Gemini AI Fit</th>
                  <th className="py-3.5 px-4">Google Drive CV</th>
                  <th className="py-3.5 px-4">HR Stage</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs">
                {filtered.map((c) => {
                  const scoreTheme = getScoreColor(c.ai_score);
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-neutral-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {getInitials(c.full_name)}
                          </div>
                          <div>
                            <div className="font-bold text-neutral-900 text-sm">
                              {c.full_name}
                            </div>
                            <div className="text-neutral-500">{c.email}</div>
                            <div className="text-[11px] text-neutral-400">
                              {c.years_experience || 0} yrs exp
                              {c.current_title ? ` · ${c.current_title}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-neutral-800">
                          {c.job_title}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {new Date(c.created_at).toLocaleDateString()}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {c.ai_score !== null ? (
                          <div className="space-y-1.5 min-w-[160px]">
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-md font-bold text-[11px] border",
                                  scoreTheme.bg
                                )}
                              >
                                {c.ai_score}/100
                              </span>
                              <span className="font-semibold text-neutral-700">
                                {c.ai_verdict}
                              </span>
                            </div>
                            <div className="h-1.5 w-28 bg-neutral-100 rounded-full overflow-hidden">
                              <div
                                className={cn("h-full rounded-full", scoreTheme.bar)}
                                style={{ width: `${c.ai_score}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-amber-700 font-medium">
                            {c.ai_status === "failed"
                              ? "AI Failed"
                              : "Pending Review"}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {c.cv_drive_url ? (
                          <a
                            href={c.cv_drive_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Open CV
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onReview(c)}
                            className="text-left text-amber-700 hover:underline font-medium"
                          >
                            {c.cv_file_name} ({c.cv_storage_status})
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin ? (
                          <select
                            value={c.hr_status}
                            onChange={(e) =>
                              onQuickStatusChange(
                                c.id,
                                e.target.value as HrCandidateStatus
                              )
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase border cursor-pointer focus:outline-none",
                              getHrStatusStyle(c.hr_status)
                            )}
                          >
                            <option value="pending" className="bg-white text-black">
                              Pending
                            </option>
                            <option value="shortlisted" className="bg-white text-black">
                              Shortlisted
                            </option>
                            <option value="interview" className="bg-white text-black">
                              Interview
                            </option>
                            <option value="hired" className="bg-white text-black">
                              Hired
                            </option>
                            <option value="rejected" className="bg-white text-black">
                              Rejected
                            </option>
                          </select>
                        ) : (
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase border",
                              getHrStatusStyle(c.hr_status)
                            )}
                          >
                            {c.hr_status}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => onReview(c)}
                          className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white font-semibold hover:bg-neutral-700"
                        >
                          Inspect
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => onRejudge(c.id)}
                            disabled={judgingCandidateId === c.id}
                            className="px-3 py-1.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 font-semibold inline-flex items-center gap-1"
                          >
                            {judgingCandidateId === c.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Sparkles className="w-3 h-3 text-purple-600" />
                            )}
                            Judge
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban Pipeline Board View */
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = filtered.filter((c) => c.hr_status === col.status);
            return (
              <div
                key={col.status}
                className="bg-neutral-100/80 rounded-2xl border border-neutral-200/80 p-3 flex flex-col gap-3 min-h-[320px]"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-800">
                    <span className={cn("w-2 h-2 rounded-full", col.dot)} />
                    {col.title}
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-neutral-600 border border-neutral-200">
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colItems.map((c) => {
                    const scoreTheme = getScoreColor(c.ai_score);
                    return (
                      <div
                        key={c.id}
                        onClick={() => onReview(c)}
                        className="bg-white rounded-xl border border-neutral-200 p-3.5 space-y-2.5 cursor-pointer hover:border-black transition-all shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-neutral-900 truncate">
                              {c.full_name}
                            </div>
                            <div className="text-[11px] text-neutral-500 truncate">
                              {c.job_title}
                            </div>
                          </div>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0",
                              scoreTheme.bg
                            )}
                          >
                            {c.ai_score !== null ? `${c.ai_score}` : "—"}
                          </span>
                        </div>

                        {c.ai_skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {c.ai_skills.slice(0, 3).map((s) => (
                              <span
                                key={s}
                                className="px-1.5 py-0.5 rounded bg-neutral-100 text-[10px] text-neutral-600"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
