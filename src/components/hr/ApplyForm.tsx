"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { JobPosting, CandidateApplication } from "@/types/hr.types";
import { cn } from "@/lib/utils";
import { integralCF } from "@/styles/fonts";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  ExternalLink,
  HardDrive,
  Database,
  ArrowRight,
  Briefcase,
} from "lucide-react";

interface ApplyFormProps {
  initialJobId?: number | null;
  jobs: JobPosting[];
}

export default function ApplyForm({ initialJobId = null, jobs }: ApplyFormProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(
    initialJobId ? String(initialJobId) : jobs[0] ? String(jobs[0].id) : ""
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [currentTitle, setCurrentTitle] = useState("");
  const [yearsExperience, setYearsExperience] = useState("2");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    candidate: CandidateApplication;
    driveUploaded: boolean;
    aiJudged: boolean;
    warnings: string[];
  } | null>(null);

  useEffect(() => {
    if (initialJobId) {
      setSelectedJobId(String(initialJobId));
    } else if (!selectedJobId && jobs.length > 0) {
      setSelectedJobId(String(jobs[0].id));
    }
  }, [initialJobId, jobs, selectedJobId]);

  const selectedJob = jobs.find((j) => String(j.id) === selectedJobId) || null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCvFile(file);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cvFile) {
      setError("Please upload your CV / Resume (PDF, DOCX, or TXT).");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("fullName", fullName);
      formData.append("email", email);
      formData.append("phone", phone);
      formData.append("currentTitle", currentTitle);
      formData.append("yearsExperience", yearsExperience);
      formData.append("linkedinUrl", linkedinUrl);
      formData.append("portfolioUrl", portfolioUrl);
      formData.append("coverNote", coverNote);
      if (selectedJobId) formData.append("jobId", selectedJobId);
      if (selectedJob) formData.append("jobTitle", selectedJob.title);
      formData.append("cv", cvFile);

      const res = await fetch("/api/candidates/apply", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit application");
      }

      setResult({
        candidate: data.candidate,
        driveUploaded: !!data.driveUploaded,
        aiJudged: !!data.aiJudged,
        warnings: data.warnings || [],
      });
    } catch (err: any) {
      setError(err.message || "Unexpected error submitting application");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const { candidate, driveUploaded, aiJudged, warnings } = result;
    return (
      <div className="bg-white rounded-3xl border border-neutral-200 p-6 sm:p-8 shadow-sm">
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className={cn("text-2xl font-bold tracking-wide", integralCF.className)}>
              APPLICATION RECEIVED
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              Thank you, <strong>{candidate.full_name}</strong>! Your application for{" "}
              <strong>{candidate.job_title}</strong> has been processed.
            </p>
          </div>
        </div>

        {/* Pipeline Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50">
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-800 mb-1">
              <Database className="w-4 h-4 text-green-600" />
              Supabase Record
            </div>
            <p className="text-xs text-green-700 font-medium">
              Saved (#{candidate.id})
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50">
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-800 mb-1">
              <HardDrive
                className={cn(
                  "w-4 h-4",
                  driveUploaded ? "text-green-600" : "text-amber-600"
                )}
              />
              Google Drive CV
            </div>
            {driveUploaded && candidate.cv_drive_url ? (
              <a
                href={candidate.cv_drive_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline font-medium"
              >
                Saved in Drive <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <p className="text-xs text-amber-700 font-medium">
                Drive sync pending
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50">
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-800 mb-1">
              <Sparkles
                className={cn(
                  "w-4 h-4",
                  aiJudged ? "text-purple-600" : "text-amber-600"
                )}
              />
              Gemini AI Judge
            </div>
            <p className="text-xs font-medium text-neutral-700">
              {aiJudged
                ? `Screened (${candidate.ai_score}/100 · ${candidate.ai_verdict})`
                : "Pending AI review"}
            </p>
          </div>
        </div>

        {aiJudged && candidate.ai_summary && (
          <div className="p-4 rounded-2xl bg-neutral-900 text-white mb-6">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-300">
                <Sparkles className="w-3.5 h-3.5" />
                Gemini AI Screening Summary
              </span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white text-black">
                Score: {candidate.ai_score}/100
              </span>
            </div>
            <p className="text-xs text-neutral-200 leading-relaxed">
              {candidate.ai_summary}
            </p>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Integration Notes:
            </div>
            {warnings.map((w, i) => (
              <p key={i}>• {w}</p>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setFullName("");
              setEmail("");
              setPhone("");
              setCoverNote("");
              setCvFile(null);
            }}
            className="px-5 py-2.5 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
          >
            Submit Another Application
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-full border border-neutral-300 text-xs font-semibold hover:bg-neutral-50 transition-colors"
          >
            Back to Open Roles
          </Link>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-neutral-300 text-xs font-semibold hover:bg-neutral-50 transition-colors"
          >
            View in Admin HR Portal <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-neutral-200 p-6 sm:p-8 shadow-sm space-y-5"
    >
      <div>
        <h2 className={cn("text-2xl font-bold tracking-wide", integralCF.className)}>
          CANDIDATE APPLICATION
        </h2>
        <p className="text-xs text-neutral-500 mt-1">
          Your information is stored in Supabase, your CV is archived in Google Drive, and Gemini AI evaluates your profile for HR review.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Position Select */}
      <div>
        <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
          Position Applying For *
        </label>
        <div className="relative">
          <Briefcase className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          >
            {jobs.length === 0 ? (
              <option value="">General Application</option>
            ) : (
              jobs.map((job) => (
                <option key={job.id} value={String(job.id)}>
                  {job.title} ({job.department} · {job.location})
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Sarah Khan"
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            Email Address *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="sarah@example.com"
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            Phone Number
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 010 9988"
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            Current Role / Title
          </label>
          <input
            type="text"
            value={currentTitle}
            onChange={(e) => setCurrentTitle(e.target.value)}
            placeholder="e.g. Full-Stack Developer"
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            Years of Experience
          </label>
          <input
            type="number"
            min={0}
            max={50}
            step={0.5}
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            LinkedIn URL
          </label>
          <input
            type="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder="https://linkedin.com/in/..."
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
            Portfolio / GitHub URL
          </label>
          <input
            type="url"
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
            placeholder="https://github.com/..."
            className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>
      </div>

      {/* CV Upload */}
      <div>
        <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
          Upload CV / Resume * (PDF, DOCX, TXT — Max 10 MB)
        </label>
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-neutral-300 hover:border-black rounded-2xl p-6 bg-neutral-50 cursor-pointer transition-colors">
          {cvFile ? (
            <div className="flex items-center gap-3 text-sm font-semibold text-neutral-900">
              <FileText className="w-6 h-6 text-black" />
              <div>
                <div>{cvFile.name}</div>
                <div className="text-[11px] text-neutral-500 font-normal">
                  {(cvFile.size / 1024).toFixed(1)} KB · Click to change file
                </div>
              </div>
            </div>
          ) : (
            <>
              <UploadCloud className="w-8 h-8 text-neutral-500 mb-2" />
              <span className="text-sm font-semibold text-neutral-800">
                Click to upload your CV
              </span>
              <span className="text-xs text-neutral-500 mt-0.5">
                Stored directly in Google Drive & evaluated by Gemini AI
              </span>
            </>
          )}
          <input
            type="file"
            accept=".pdf,.doc,.docx,.txt,.md"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <div>
        <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
          Cover Note / Summary
        </label>
        <textarea
          rows={3}
          value={coverNote}
          onChange={(e) => setCoverNote(e.target.value)}
          placeholder="Briefly highlight your relevant achievements or motivation..."
          className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-black hover:bg-neutral-800 text-white py-3.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Uploading CV to Drive & Judging with Gemini AI...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4 text-yellow-300" />
            Submit Application & Run AI Evaluation
          </>
        )}
      </button>
    </form>
  );
}
