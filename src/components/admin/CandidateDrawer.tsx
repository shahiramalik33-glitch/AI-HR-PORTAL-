"use client";

import React, { useState, useEffect } from "react";
import { CandidateApplication, HrCandidateStatus } from "@/types/hr.types";
import { cn } from "@/lib/utils";
import {
  ScoreGauge,
  getHrStatusStyle,
  getInitials,
} from "./ScoreGauge";
import {
  X,
  Mail,
  Phone,
  Linkedin,
  Globe,
  HardDrive,
  ExternalLink,
  AlertCircle,
  Loader2,
  Sparkles,
  ThumbsUp,
  AlertTriangle,
  Trash2,
  FileText,
  Calendar,
  MessageSquarePlus,
  Send,
  Copy,
  Check,
} from "lucide-react";

interface CandidateDrawerProps {
  candidate: CandidateApplication | null;
  isAdmin: boolean;
  accessToken?: string;
  editHrStatus: HrCandidateStatus;
  editHrNotes: string;
  savingCandidate: boolean;
  judgingCandidateId: number | null;
  uploadingDriveId: number | null;
  onClose: () => void;
  onChangeStatus: (status: HrCandidateStatus) => void;
  onChangeNotes: (notes: string) => void;
  onSaveDecision: () => void;
  onRejudge: (id: number) => void;
  onUploadDrive: (id: number, file?: File | null) => void;
  onDelete: (id: number) => void;
}

const HR_STAGES: { value: HrCandidateStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview", label: "Interview" },
  { value: "hired", label: "Hired" },
  { value: "rejected", label: "Rejected" },
];

export default function CandidateDrawer({
  candidate,
  isAdmin,
  accessToken,
  editHrStatus,
  editHrNotes,
  savingCandidate,
  judgingCandidateId,
  uploadingDriveId,
  onClose,
  onChangeStatus,
  onChangeNotes,
  onSaveDecision,
  onRejudge,
  onUploadDrive,
  onDelete,
}: CandidateDrawerProps) {
  const [kitLoading, setKitLoading] = useState<string | null>(null);
  const [kitOutput, setKitOutput] = useState<{
    type: "questions" | "invite_email" | "rejection_email";
    result: any;
  } | null>(null);
  const [kitError, setKitError] = useState<string | null>(null);
  const [copiedKit, setCopiedKit] = useState(false);

  useEffect(() => {
    setKitOutput(null);
    setKitError(null);
    setCopiedKit(false);
  }, [candidate?.id]);

  if (!candidate) return null;

  const handleGenerateKit = async (
    type: "questions" | "invite_email" | "rejection_email"
  ) => {
    if (!accessToken) return;
    setKitLoading(type);
    setKitError(null);
    try {
      const res = await fetch(
        `/api/admin/candidates/${candidate.id}/interview-kit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ type }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate AI kit");
      setKitOutput({ type, result: data.result });
    } catch (err: any) {
      setKitError(err.message);
    } finally {
      setKitLoading(null);
    }
  };

  const handleCopyKit = () => {
    if (!kitOutput) return;
    const text =
      kitOutput.type === "questions"
        ? (kitOutput.result?.questions || [])
            .map((q: any, i: number) => `${i + 1}. [${q.topic}] ${q.question}`)
            .join("\n")
        : `Subject: ${kitOutput.result?.subject || ""}\n\n${
            kitOutput.result?.body || ""
          }`;
    navigator.clipboard.writeText(text);
    setCopiedKit(true);
    setTimeout(() => setCopiedKit(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={onClose}
        aria-label="Close drawer overlay"
      />

      <aside className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Sticky Top Header */}
        <div className="px-6 py-5 border-b border-neutral-200 flex items-start justify-between gap-4 bg-white">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-neutral-900 text-white font-bold text-sm flex items-center justify-center shrink-0">
              {getInitials(candidate.full_name)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-neutral-900 truncate">
                  {candidate.full_name}
                </h2>
                <span
                  className={cn(
                    "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                    getHrStatusStyle(candidate.hr_status)
                  )}
                >
                  {candidate.hr_status}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5 truncate">
                {candidate.job_title} · {candidate.years_experience || 0} yrs
                experience
                {candidate.current_title ? ` · ${candidate.current_title}` : ""}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-neutral-100 text-neutral-500 hover:text-black transition-colors"
            aria-label="Close candidate details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-neutral-50/50">
          {/* Contact & Meta */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Candidate Profile &amp; Links
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-neutral-700">
              <a
                href={`mailto:${candidate.email}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                {candidate.email}
              </a>
              {candidate.phone && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100">
                  <Phone className="w-3.5 h-3.5" />
                  {candidate.phone}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100">
                <Calendar className="w-3.5 h-3.5" />
                Applied {new Date(candidate.created_at).toLocaleDateString()}
              </span>
              {candidate.linkedin_url && (
                <a
                  href={candidate.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200"
                >
                  <Linkedin className="w-3.5 h-3.5" />
                  LinkedIn
                </a>
              )}
              {candidate.portfolio_url && (
                <a
                  href={candidate.portfolio_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Portfolio / GitHub
                </a>
              )}
            </div>
          </div>

          {/* Google Drive CV Card */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-800">
                <HardDrive className="w-4 h-4 text-blue-600" />
                Google Drive CV Document
              </div>
              <span className="text-[11px] text-neutral-500 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" />
                {candidate.cv_file_name}
              </span>
            </div>

            {candidate.cv_drive_url ? (
              <a
                href={candidate.cv_drive_url}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
              >
                <HardDrive className="w-4 h-4" />
                Open CV in Google Drive
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      Drive status: {candidate.cv_storage_status}
                    </div>
                    {candidate.cv_storage_error && (
                      <div className="text-[11px] opacity-90 mt-0.5">
                        {candidate.cv_storage_error}
                      </div>
                    )}
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onUploadDrive(candidate.id)}
                      disabled={uploadingDriveId === candidate.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      {uploadingDriveId === candidate.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <HardDrive className="w-3.5 h-3.5" />
                      )}
                      Retry Drive Upload
                    </button>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold cursor-pointer">
                      Upload File to Drive
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,.md"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onUploadDrive(candidate.id, f);
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {candidate.cover_note && (
            <div className="bg-white rounded-2xl border border-neutral-200 p-4 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                Applicant Cover Note
              </div>
              <p className="text-neutral-700 leading-relaxed">
                {candidate.cover_note}
              </p>
            </div>
          )}

          {/* Gemini AI Evaluation Panel */}
          <div className="bg-white rounded-2xl border border-purple-200/80 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm text-neutral-900">
                <Sparkles className="w-4 h-4 text-purple-600" />
                Gemini AI Evaluation
                {candidate.ai_model_used && (
                  <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                    {candidate.ai_model_used}
                  </span>
                )}
              </div>

              {isAdmin && (
                <button
                  onClick={() => onRejudge(candidate.id)}
                  disabled={judgingCandidateId === candidate.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition-colors"
                >
                  {judgingCandidateId === candidate.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Re-Judge CV
                </button>
              )}
            </div>

            {candidate.ai_score !== null ? (
              <>
                <div className="flex items-center gap-4 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/70">
                  <ScoreGauge score={candidate.ai_score} size={74} />
                  <div>
                    <div className="text-base font-bold text-neutral-900">
                      {candidate.ai_verdict}
                    </div>
                    {candidate.ai_recommended_role && (
                      <div className="text-xs text-neutral-600 mt-0.5">
                        Best Fit Role:{" "}
                        <strong className="text-neutral-900">
                          {candidate.ai_recommended_role}
                        </strong>
                      </div>
                    )}
                    {candidate.ai_judged_at && (
                      <div className="text-[11px] text-neutral-400 mt-1">
                        Evaluated{" "}
                        {new Date(candidate.ai_judged_at).toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                {candidate.ai_summary && (
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    {candidate.ai_summary}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-emerald-50/50 rounded-xl p-3.5 border border-emerald-200/70">
                    <div className="font-bold text-emerald-800 flex items-center gap-1.5 mb-2">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Key Strengths
                    </div>
                    <ul className="space-y-1 text-neutral-700">
                      {(candidate.ai_strengths || []).map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-amber-50/50 rounded-xl p-3.5 border border-amber-200/70">
                    <div className="font-bold text-amber-800 flex items-center gap-1.5 mb-2">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Gaps &amp; Risks
                    </div>
                    <ul className="space-y-1 text-neutral-700">
                      {(candidate.ai_weaknesses || []).map((w, i) => (
                        <li key={i}>• {w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {candidate.ai_skills?.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                      Extracted Skills
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {candidate.ai_skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-[11px] font-medium text-neutral-800"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                {candidate.ai_error ||
                  "Gemini AI evaluation has not completed yet. Click Re-Judge CV above."}
              </div>
            )}
          </div>

          {/* Smart AI Interview & Outreach Kit */}
          {isAdmin && (
            <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  Smart AI HR Kit
                </div>
                {kitOutput && (
                  <button
                    type="button"
                    onClick={handleCopyKit}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-700 hover:text-black"
                  >
                    {copiedKit ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedKit ? "Copied" : "Copy"}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!!kitLoading}
                  onClick={() => handleGenerateKit("questions")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {kitLoading === "questions" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                  )}
                  Tailored Interview Questions
                </button>
                <button
                  type="button"
                  disabled={!!kitLoading}
                  onClick={() => handleGenerateKit("invite_email")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold disabled:opacity-50"
                >
                  {kitLoading === "invite_email" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  Draft Interview Invite
                </button>
                <button
                  type="button"
                  disabled={!!kitLoading}
                  onClick={() => handleGenerateKit("rejection_email")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-semibold disabled:opacity-50"
                >
                  {kitLoading === "rejection_email" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5 text-rose-600" />
                  )}
                  Draft Rejection Email
                </button>
              </div>

              {kitError && (
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">
                  {kitError}
                </div>
              )}

              {kitOutput?.type === "questions" && (
                <div className="space-y-2 pt-1">
                  {(kitOutput.result?.questions || []).map(
                    (q: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/70 text-xs space-y-1"
                      >
                        <div className="font-bold text-neutral-900">
                          {idx + 1}. {q.question}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          <strong>{q.topic}:</strong> {q.what_to_look_for}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}

              {(kitOutput?.type === "invite_email" ||
                kitOutput?.type === "rejection_email") && (
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/70 text-xs space-y-2">
                  <div className="font-bold text-neutral-900">
                    Subject: {kitOutput.result?.subject}
                  </div>
                  <p className="text-neutral-700 whitespace-pre-wrap leading-relaxed">
                    {kitOutput.result?.body}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* HR Pipeline Decision */}
          {isAdmin && (
            <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                HR Hiring Decision
              </div>

              <div className="flex flex-wrap gap-1.5">
                {HR_STAGES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => onChangeStatus(st.value)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors",
                      editHrStatus === st.value
                        ? getHrStatusStyle(st.value)
                        : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Reviewer Notes
                </label>
                <textarea
                  rows={3}
                  value={editHrNotes}
                  onChange={(e) => onChangeNotes(e.target.value)}
                  placeholder="Interview feedback, compensation expectations, next steps..."
                  className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {isAdmin && (
          <div className="px-6 py-4 border-t border-neutral-200 bg-white flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onDelete(candidate.id)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-xl transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Candidate
            </button>
            <button
              type="button"
              onClick={onSaveDecision}
              disabled={savingCandidate}
              className="px-6 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              {savingCandidate ? "Saving..." : "Save HR Decision"}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
