"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { integralCF } from "@/styles/fonts";
import { cn } from "@/lib/utils";
import {
  CandidateApplication,
  DriveFileSummary,
  HrCandidateStatus,
  JobPosting,
} from "@/types/hr.types";
import AdminOverview from "@/components/admin/AdminOverview";
import CandidatesPipeline from "@/components/admin/CandidatesPipeline";
import CandidateDrawer from "@/components/admin/CandidateDrawer";
import { getInitials } from "@/components/admin/ScoreGauge";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Sparkles,
  HardDrive,
  Database,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  Plus,
  Trash2,
  RefreshCw,
  Copy,
  ExternalLink,
  Loader2,
  LogIn,
  FileText,
  X,
  AlertTriangle,
  Download,
  ArrowUpRight,
} from "lucide-react";

const SQL_SCHEMA = `-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/rvttsvvttibefirbzqrr/sql/new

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
CREATE POLICY "Allow public read on jobs" ON public.jobs FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow manage on jobs" ON public.jobs;
CREATE POLICY "Allow manage on jobs" ON public.jobs FOR ALL USING (true);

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
  cv_file_name TEXT NOT NULL,
  cv_mime_type TEXT DEFAULT 'application/pdf',
  cv_file_size BIGINT DEFAULT 0,
  cv_drive_file_id TEXT,
  cv_drive_url TEXT,
  cv_storage_status TEXT NOT NULL DEFAULT 'pending',
  cv_storage_error TEXT,
  cv_extracted_text TEXT,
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
  hr_status TEXT NOT NULL DEFAULT 'pending' CHECK (hr_status IN ('pending', 'shortlisted', 'interview', 'rejected', 'hired')),
  hr_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public insert on candidates" ON public.candidates;
CREATE POLICY "Allow public insert on candidates" ON public.candidates FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow read on candidates" ON public.candidates;
CREATE POLICY "Allow read on candidates" ON public.candidates FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow manage on candidates" ON public.candidates;
CREATE POLICY "Allow manage on candidates" ON public.candidates FOR ALL USING (true);`;

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "viewer";
  createdAt: string;
  lastSignInAt: string | null;
}

interface IntegrationsState {
  supabase: {
    connected: boolean;
    projectId: string;
    tablesReady: boolean;
    jobsCount: number;
    error: string | null;
  };
  googleDrive: {
    connected: boolean;
    folderId: string;
    folderUrl: string;
    folderName?: string;
    fileCount: number;
    error?: string;
  };
  driveFiles: DriveFileSummary[];
  gemini: {
    configured: boolean;
    connected: boolean;
    model: string;
    error?: string;
  };
}

type DashboardTab = "overview" | "candidates" | "jobs" | "integrations" | "users";

export default function AdminHrDashboardPage() {
  const { user, session, isAdmin, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");

  const [candidates, setCandidates] = useState<CandidateApplication[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [jobsSource, setJobsSource] = useState<"supabase" | "fallback">("fallback");
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [integrations, setIntegrations] = useState<IntegrationsState | null>(null);
  const [users, setUsers] = useState<ManagedUser[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  // Selected candidate drawer state
  const [selectedCandidate, setSelectedCandidate] =
    useState<CandidateApplication | null>(null);
  const [editHrStatus, setEditHrStatus] = useState<HrCandidateStatus>("pending");
  const [editHrNotes, setEditHrNotes] = useState("");
  const [savingCandidate, setSavingCandidate] = useState(false);
  const [judgingCandidateId, setJudgingCandidateId] = useState<number | null>(null);
  const [uploadingDriveId, setUploadingDriveId] = useState<number | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);

  // New Job form
  const [showAddJob, setShowAddJob] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [jobDept, setJobDept] = useState("Engineering");
  const [jobLocation, setJobLocation] = useState("Remote");
  const [jobType, setJobType] = useState("Full-time");
  const [jobSalary, setJobSalary] = useState("$90k - $130k");
  const [jobLevel, setJobLevel] = useState("Mid-Senior");
  const [jobSkills, setJobSkills] = useState("TypeScript, Next.js, AI");
  const [jobDesc, setJobDesc] = useState("");
  const [savingJob, setSavingJob] = useState(false);

  // New User form
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "viewer">("viewer");
  const [createUserLoading, setCreateUserLoading] = useState(false);

  // Import from Drive loading
  const [importingFileId, setImportingFileId] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    if (!session?.access_token) return;
    setLoadingData(true);
    try {
      const headers = { Authorization: `Bearer ${session.access_token}` };
      const [candRes, jobRes, intRes] = await Promise.all([
        fetch("/api/admin/candidates", { headers }),
        fetch("/api/admin/jobs", { headers }),
        fetch("/api/admin/integrations", { headers }),
      ]);

      const candData = await candRes.json();
      const jobData = await jobRes.json();
      const intData = await intRes.json();

      setCandidates(candData.candidates || []);
      setJobs(jobData.jobs || []);
      setJobsSource(jobData.source || "fallback");
      setSchemaMissing(Boolean(candData.schemaMissing || jobData.schemaMissing));
      if (intRes.ok) {
        setIntegrations(intData);
      }
    } catch (err: any) {
      console.error("Dashboard load error:", err);
    } finally {
      setLoadingData(false);
    }
  }, [session?.access_token]);

  const loadUsers = useCallback(async () => {
    if (!session?.access_token || !isAdmin) return;
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (res.ok) setUsers(data.users || []);
    } catch (err) {
      console.error("Load users error:", err);
    }
  }, [session?.access_token, isAdmin]);

  useEffect(() => {
    if (session?.access_token) {
      loadDashboardData();
      if (isAdmin) loadUsers();
    }
  }, [session?.access_token, isAdmin, loadDashboardData, loadUsers]);

  const openCandidateDrawer = (c: CandidateApplication) => {
    setSelectedCandidate(c);
    setEditHrStatus(c.hr_status || "pending");
    setEditHrNotes(c.hr_notes || "");
  };

  const handleSaveCandidateDecision = async () => {
    if (!selectedCandidate || !isAdmin || !session?.access_token) return;
    setSavingCandidate(true);
    try {
      const res = await fetch("/api/admin/candidates", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          id: selectedCandidate.id,
          hr_status: editHrStatus,
          hr_notes: editHrNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update candidate");

      setSelectedCandidate(data.candidate);
      setCandidates((prev) =>
        prev.map((item) => (item.id === data.candidate.id ? data.candidate : item))
      );
      setNotification({
        type: "success",
        message: `Updated ${data.candidate.full_name} to "${editHrStatus.toUpperCase()}"`,
      });
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setSavingCandidate(false);
    }
  };

  const handleQuickStatusChange = async (
    candidateId: number,
    nextStatus: HrCandidateStatus
  ) => {
    if (!isAdmin || !session?.access_token) return;
    try {
      const res = await fetch("/api/admin/candidates", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ id: candidateId, hr_status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");

      setCandidates((prev) =>
        prev.map((item) => (item.id === candidateId ? data.candidate : item))
      );
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate(data.candidate);
        setEditHrStatus(nextStatus);
      }
      setNotification({
        type: "success",
        message: `Moved ${data.candidate.full_name} to ${nextStatus.toUpperCase()}`,
      });
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    }
  };

  const handleRejudgeCandidate = async (candidateId: number) => {
    if (!isAdmin || !session?.access_token) return;
    setJudgingCandidateId(candidateId);
    setNotification(null);
    try {
      const res = await fetch(`/api/admin/candidates/${candidateId}/judge`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gemini AI judgment failed");

      setCandidates((prev) =>
        prev.map((item) => (item.id === candidateId ? data.candidate : item))
      );
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate(data.candidate);
      }
      setNotification({
        type: "success",
        message: `Gemini AI evaluated ${data.candidate.full_name}: ${data.candidate.ai_score}/100 (${data.candidate.ai_verdict})`,
      });
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setJudgingCandidateId(null);
    }
  };

  const handleUploadCandidateDrive = async (
    candidateId: number,
    file?: File | null
  ) => {
    if (!isAdmin || !session?.access_token) return;
    setUploadingDriveId(candidateId);
    setNotification(null);
    try {
      let res: Response;
      if (file) {
        const fd = new FormData();
        fd.append("cv", file);
        res = await fetch(`/api/admin/candidates/${candidateId}/upload-drive`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
          body: fd,
        });
      } else {
        res = await fetch(`/api/admin/candidates/${candidateId}/upload-drive`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Drive upload failed");

      setCandidates((prev) =>
        prev.map((item) => (item.id === candidateId ? data.candidate : item))
      );
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate(data.candidate);
      }
      setNotification({
        type: "success",
        message: `Uploaded ${data.candidate.full_name}'s CV to Google Drive!`,
      });
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setUploadingDriveId(null);
    }
  };

  const handleDeleteCandidate = async (candidateId: number) => {
    if (!isAdmin || !session?.access_token) return;
    try {
      const res = await fetch(`/api/admin/candidates?id=${candidateId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete candidate");

      setCandidates((prev) => prev.filter((c) => c.id !== candidateId));
      if (selectedCandidate?.id === candidateId) setSelectedCandidate(null);
      setNotification({ type: "success", message: "Candidate removed." });
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    }
  };

  const handleSeedJobs = async () => {
    if (!isAdmin || !session?.access_token) return;
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "seed" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to seed jobs");
      setNotification({ type: "success", message: data.message });
      loadDashboardData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !session?.access_token) return;
    setSavingJob(true);
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          title: jobTitle,
          department: jobDept,
          location: jobLocation,
          employment_type: jobType,
          salary_range: jobSalary,
          experience_level: jobLevel,
          required_skills: jobSkills,
          description: jobDesc,
          status: "open",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create job");
      setNotification({ type: "success", message: `Posted "${jobTitle}"!` });
      setShowAddJob(false);
      setJobTitle("");
      setJobDesc("");
      loadDashboardData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setSavingJob(false);
    }
  };

  const handleToggleJobStatus = async (job: JobPosting) => {
    if (!isAdmin || !session?.access_token) return;
    const nextStatus = job.status === "open" ? "closed" : "open";
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ id: job.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update job");
      loadDashboardData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    }
  };

  const handleDeleteJob = async (id: number) => {
    if (!isAdmin || !session?.access_token) return;
    try {
      const res = await fetch(`/api/admin/jobs?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete job");
      loadDashboardData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    }
  };

  const handleBatchJudgePending = async () => {
    if (!isAdmin || !session?.access_token) return;
    const pending = candidates.filter((c) => c.ai_score === null);
    if (pending.length === 0) return;
    setBatchBusy(true);
    let judgedCount = 0;
    for (const cand of pending) {
      try {
        const res = await fetch(`/api/admin/candidates/${cand.id}/judge`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) judgedCount++;
      } catch {
        // continue batch
      }
    }
    await loadDashboardData();
    setBatchBusy(false);
    setNotification({
      type: "success",
      message: `Batch AI evaluation completed for ${judgedCount} of ${pending.length} pending candidate(s).`,
    });
  };

  const handleBatchAutoShortlist = async () => {
    if (!isAdmin || !session?.access_token) return;
    const highFits = candidates.filter(
      (c) => c.hr_status === "pending" && (c.ai_score ?? 0) >= 75
    );
    if (highFits.length === 0) return;
    setBatchBusy(true);
    let updatedCount = 0;
    for (const cand of highFits) {
      try {
        const res = await fetch("/api/admin/candidates", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ id: cand.id, hr_status: "shortlisted" }),
        });
        if (res.ok) updatedCount++;
      } catch {
        // continue batch
      }
    }
    await loadDashboardData();
    setBatchBusy(false);
    setNotification({
      type: "success",
      message: `Auto-shortlisted ${updatedCount} candidate(s) with Gemini AI score ≥ 75.`,
    });
  };

  const handleImportDriveFile = async (file: DriveFileSummary) => {
    if (!isAdmin || !session?.access_token) return;
    setImportingFileId(file.id);
    try {
      const res = await fetch("/api/admin/integrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "import_drive_cv",
          fileId: file.id,
          fileName: file.name,
          webViewLink: file.webViewLink,
          jobId: jobs[0]?.id || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setNotification({
        type: "success",
        message: `Imported "${file.name}" into Supabase and judged with Gemini AI!`,
      });
      loadDashboardData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setImportingFileId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !session?.access_token) return;
    setCreateUserLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          fullName: newFullName,
          role: newUserRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user");
      setNotification({
        type: "success",
        message: `User ${newEmail} created as ${newUserRole.toUpperCase()}`,
      });
      setNewEmail("");
      setNewPassword("");
      setNewFullName("");
      loadUsers();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setCreateUserLoading(false);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto my-16 px-4 text-center">
        <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-sm">
          <div className="w-14 h-14 bg-neutral-100 text-neutral-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <LogIn className="w-7 h-7" />
          </div>
          <h1 className={cn("text-2xl font-bold mb-2", integralCF.className)}>
            ADMIN HR PORTAL
          </h1>
          <p className="text-sm text-neutral-600 mb-6">
            Sign in to access executive recruiting analytics, Google Drive CVs,
            and Gemini AI candidate evaluations.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="bg-black hover:bg-neutral-800 text-white px-6 py-2.5 rounded-xl text-sm font-medium transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="border border-neutral-300 hover:bg-neutral-50 px-6 py-2.5 rounded-xl text-sm font-medium transition-colors"
            >
              Register Admin
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const navItems: {
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    {
      id: "candidates",
      label: "Candidates",
      icon: Users,
      badge: candidates.length,
    },
    { id: "jobs", label: "Job Postings", icon: Briefcase, badge: jobs.length },
    { id: "integrations", label: "Drive & AI", icon: HardDrive },
    ...(isAdmin
      ? [{ id: "users" as DashboardTab, label: "Team Roles", icon: ShieldCheck, badge: users.length }]
      : []),
  ];

  const pageHeading: Record<DashboardTab, { title: string; subtitle: string }> = {
    overview: {
      title: "Executive HR Overview",
      subtitle: "Real-time hiring funnel, Gemini AI scores, and system telemetry",
    },
    candidates: {
      title: "Candidate Pipeline",
      subtitle: "Inspect applicants, review AI evaluations, and manage hiring stages",
    },
    jobs: {
      title: "Job Requisitions",
      subtitle: "Publish, manage, and track open positions across departments",
    },
    integrations: {
      title: "Drive, Supabase & Gemini AI",
      subtitle: "Connected infrastructure, Drive CV vault, and database schema",
    },
    users: {
      title: "Team & Access Control",
      subtitle: "Manage Admin and Viewer permissions for your recruiting team",
    },
  };

  return (
    <div className="bg-neutral-50/80 min-h-[calc(100vh-80px)] border-t border-neutral-200/70">
      <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row">
        {/* Left Sidebar */}
        <aside className="lg:w-64 lg:min-h-[calc(100vh-80px)] bg-white border-b lg:border-b-0 lg:border-r border-neutral-200/80 p-4 lg:p-5 flex flex-col justify-between gap-6 shrink-0">
          <div className="space-y-6">
            <div className="px-2">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("text-base font-bold tracking-wide", integralCF.className)}>
                  HR COMMAND
                </span>
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-black text-white">
                    <ShieldCheck className="w-3 h-3 text-yellow-400" />
                    ADMIN
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
                    <Eye className="w-3 h-3" />
                    VIEWER
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-500 mt-1">
                Talent Acquisition &amp; AI Screening
              </p>
            </div>

            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all shrink-0 lg:w-full",
                      active
                        ? "bg-neutral-900 text-white shadow-xs"
                        : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {typeof item.badge === "number" && (
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10px] font-bold",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-neutral-100 text-neutral-600"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Footer */}
          <div className="hidden lg:block space-y-3 pt-4 border-t border-neutral-200/80">
            <Link
              href="/"
              className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-black transition-colors"
            >
              <span>Public Careers Site</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(user.email || "HR")}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-neutral-900 truncate">
                  {user.email}
                </div>
                <div className="text-[10px] text-neutral-500 uppercase font-semibold">
                  {isAdmin ? "Full HR Access" : "Read-Only"}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-5 sm:p-7 lg:p-8 space-y-6 min-w-0">
          {/* Workspace Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
                {pageHeading[activeTab].title}
              </h1>
              <p className="text-xs text-neutral-500 mt-0.5">
                {pageHeading[activeTab].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/apply"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Candidate
              </Link>
              <button
                onClick={loadDashboardData}
                disabled={loadingData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-neutral-200 text-xs font-semibold hover:bg-neutral-50 transition-colors"
              >
                <RefreshCw
                  className={cn("w-3.5 h-3.5", loadingData && "animate-spin")}
                />
                Sync
              </button>
            </div>
          </div>

          {/* Schema Setup Banner */}
          {schemaMissing && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-sm">
                    Supabase Tables Not Created Yet (`jobs` &amp; `candidates`)
                  </div>
                  <p>
                    Copy the SQL schema and run it once in your Supabase SQL
                    Editor for project <code>rvttsvvttibefirbzqrr</code>.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedSql ? "Copied!" : "Copy SQL"}
                </button>
                <a
                  href="https://supabase.com/dashboard/project/rvttsvvttibefirbzqrr/sql/new"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-400 text-amber-950 text-xs font-semibold hover:bg-amber-100"
                >
                  Open SQL Editor <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Notification Toast */}
          {notification && (
            <div
              className={cn(
                "p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3",
                notification.type === "success" &&
                  "bg-emerald-50 border-emerald-200 text-emerald-800",
                notification.type === "error" &&
                  "bg-rose-50 border-rose-200 text-rose-700",
                notification.type === "info" &&
                  "bg-blue-50 border-blue-200 text-blue-800"
              )}
            >
              <div className="flex items-center gap-2">
                {notification.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{notification.message}</span>
              </div>
              <button onClick={() => setNotification(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB VIEWS */}
          {activeTab === "overview" && (
            <AdminOverview
              candidates={candidates}
              jobs={jobs}
              accessToken={session?.access_token}
              integrations={integrations}
              onReviewCandidate={openCandidateDrawer}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          )}

          {activeTab === "candidates" && (
            <CandidatesPipeline
              candidates={candidates}
              isAdmin={isAdmin}
              judgingCandidateId={judgingCandidateId}
              batchBusy={batchBusy}
              onReview={openCandidateDrawer}
              onRejudge={handleRejudgeCandidate}
              onQuickStatusChange={handleQuickStatusChange}
              onBatchJudgePending={handleBatchJudgePending}
              onBatchAutoShortlist={handleBatchAutoShortlist}
            />
          )}

          {activeTab === "jobs" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-neutral-200/80 p-4">
                <div className="text-xs text-neutral-600">
                  Data Source:{" "}
                  <strong className="uppercase text-neutral-900">
                    {jobsSource}
                  </strong>
                  {jobsSource === "fallback" &&
                    " (Seed jobs into Supabase to manage postings)"}
                </div>
                {isAdmin && (
                  <div className="flex gap-2">
                    <button
                      onClick={handleSeedJobs}
                      className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold hover:bg-neutral-50"
                    >
                      Seed Default Jobs
                    </button>
                    <button
                      onClick={() => setShowAddJob(!showAddJob)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Post New Job
                    </button>
                  </div>
                )}
              </div>

              {showAddJob && isAdmin && (
                <form
                  onSubmit={handleCreateJob}
                  className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4"
                >
                  <h3 className="text-sm font-bold">Create New Job Requisition</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      required
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Job Title *"
                      className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                    />
                    <input
                      value={jobDept}
                      onChange={(e) => setJobDept(e.target.value)}
                      placeholder="Department"
                      className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                    />
                    <input
                      value={jobLocation}
                      onChange={(e) => setJobLocation(e.target.value)}
                      placeholder="Location"
                      className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                    />
                    <input
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value)}
                      placeholder="Employment Type"
                      className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                    />
                    <input
                      value={jobSalary}
                      onChange={(e) => setJobSalary(e.target.value)}
                      placeholder="Salary Range"
                      className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                    />
                    <input
                      value={jobLevel}
                      onChange={(e) => setJobLevel(e.target.value)}
                      placeholder="Experience Level"
                      className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                    />
                  </div>
                  <input
                    value={jobSkills}
                    onChange={(e) => setJobSkills(e.target.value)}
                    placeholder="Required Skills (comma-separated)"
                    className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                  />
                  <textarea
                    required
                    rows={3}
                    value={jobDesc}
                    onChange={(e) => setJobDesc(e.target.value)}
                    placeholder="Job Description & Responsibilities *"
                    className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingJob}
                      className="px-5 py-2.5 rounded-xl bg-black text-white text-xs font-semibold"
                    >
                      {savingJob ? "Publishing..." : "Publish Job"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddJob(false)}
                      className="px-5 py-2.5 rounded-xl border border-neutral-300 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {jobs.map((job) => {
                  const applicantCount = candidates.filter(
                    (c) => c.job_id === job.id || c.job_title === job.title
                  ).length;
                  return (
                    <div
                      key={job.id}
                      className="bg-white rounded-2xl border border-neutral-200/80 p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-neutral-100 text-[11px] font-semibold text-neutral-700">
                            {job.department} · {job.location}
                          </span>
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase",
                              job.status === "open"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-neutral-200 text-neutral-600"
                            )}
                          >
                            {job.status}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-neutral-900">
                          {job.title}
                        </h3>
                        <p className="text-xs text-neutral-600 mt-1 line-clamp-2">
                          {job.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-700">
                          {applicantCount} Applicant
                          {applicantCount === 1 ? "" : "s"}
                        </span>
                        {isAdmin && jobsSource === "supabase" && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleToggleJobStatus(job)}
                              className="px-3 py-1 rounded-lg border border-neutral-200 hover:bg-neutral-50 font-semibold"
                            >
                              {job.status === "open" ? "Close" : "Reopen"}
                            </button>
                            <button
                              onClick={() => handleDeleteJob(job.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === "integrations" && (
            <section className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Database className="w-4 h-4 text-emerald-600" />
                      Supabase DB
                    </div>
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase",
                        integrations?.supabase.tablesReady
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      )}
                    >
                      {integrations?.supabase.tablesReady
                        ? "Connected"
                        : "Run SQL"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    Project ID: <code>rvttsvvttibefirbzqrr</code>
                  </p>
                  {integrations?.supabase.error && (
                    <p className="text-[11px] text-amber-700">
                      {integrations.supabase.error}
                    </p>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <HardDrive className="w-4 h-4 text-blue-600" />
                      Google Drive
                    </div>
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase",
                        integrations?.googleDrive.connected
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      )}
                    >
                      {integrations?.googleDrive.connected
                        ? "Connected"
                        : "Auth Issue"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    Folder:{" "}
                    <a
                      href={
                        integrations?.googleDrive.folderUrl ||
                        "https://drive.google.com/drive/folders/1-xbHNe09GePFM_iCyLJbWcofyyW-P3zJ"
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 hover:underline inline-flex items-center gap-1"
                    >
                      {integrations?.googleDrive.folderName ||
                        "1-xbHNe09GePFM_iCyLJbWcofyyW-P3zJ"}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </p>
                  {integrations?.googleDrive.error && (
                    <p className="text-[11px] text-rose-600">
                      {integrations.googleDrive.error}
                    </p>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      Gemini AI Judge
                    </div>
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase",
                        integrations?.gemini.connected
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      )}
                    >
                      {integrations?.gemini.connected ? "Connected" : "Key Needed"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    Model:{" "}
                    <code>
                      {integrations?.gemini.model || "gemini-3.5-flash-lite"}
                    </code>
                  </p>
                  {integrations?.gemini.error && (
                    <p className="text-[11px] text-amber-700">
                      {integrations.gemini.error}
                    </p>
                  )}
                </div>
              </div>

              {/* Google Drive Folder Files */}
              <div className="bg-white rounded-2xl border border-neutral-200/80 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-bold">
                      CV Files in Google Drive Vault
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Folder <code>1-xbHNe09GePFM_iCyLJbWcofyyW-P3zJ</code>
                    </p>
                  </div>
                  <a
                    href="https://drive.google.com/drive/folders/1-xbHNe09GePFM_iCyLJbWcofyyW-P3zJ"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold hover:bg-neutral-50"
                  >
                    Open Drive Folder <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {!integrations?.driveFiles?.length ? (
                  <p className="text-xs text-neutral-500 py-6 text-center bg-neutral-50 rounded-xl">
                    {integrations?.googleDrive.connected
                      ? "No CV files found in the Google Drive folder yet."
                      : "Google Drive files cannot be listed until GOOGLE_DRIVE_REFRESH_TOKEN matches your OAuth Client ID & Secret."}
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {integrations.driveFiles.map((file) => {
                      const alreadyLinked = candidates.some(
                        (c) => c.cv_drive_file_id === file.id
                      );
                      return (
                        <div
                          key={file.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                            <div>
                              <div className="font-semibold text-neutral-900">
                                {file.name}
                              </div>
                              <div className="text-[11px] text-neutral-400">
                                {file.mimeType}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 font-semibold inline-flex items-center gap-1"
                              >
                                View <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {isAdmin && !alreadyLinked && (
                              <button
                                onClick={() => handleImportDriveFile(file)}
                                disabled={importingFileId === file.id}
                                className="px-3 py-1.5 rounded-lg bg-black text-white font-semibold inline-flex items-center gap-1"
                              >
                                {importingFileId === file.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                Import &amp; Judge
                              </button>
                            )}
                            {alreadyLinked && (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                                Linked in Supabase
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SQL Schema Block */}
              <div className="bg-white rounded-2xl border border-neutral-200/80 p-6">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold">Supabase SQL Schema</h3>
                    <p className="text-xs text-neutral-500">
                      Schema for <code>public.jobs</code> and{" "}
                      <code>public.candidates</code>
                    </p>
                  </div>
                  <button
                    onClick={handleCopySql}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-white text-xs font-semibold"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedSql ? "Copied SQL!" : "Copy SQL"}
                  </button>
                </div>
                <pre className="bg-neutral-900 text-neutral-100 text-[11px] p-4 rounded-xl overflow-x-auto max-h-60">
                  {SQL_SCHEMA}
                </pre>
              </div>
            </section>
          )}

          {activeTab === "users" && isAdmin && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateUser}
                className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200/80 p-6 space-y-4 h-fit"
              >
                <h3 className="text-sm font-bold">Add HR Team Member</h3>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                />
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Password (min 6 chars) *"
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                />
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as any)}
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                >
                  <option value="viewer">Viewer (Read-Only)</option>
                  <option value="admin">Admin (Full HR Control)</option>
                </select>
                <button
                  type="submit"
                  disabled={createUserLoading}
                  className="w-full py-2.5 rounded-xl bg-black text-white text-xs font-semibold"
                >
                  {createUserLoading ? "Creating..." : "Create Account"}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200/80 p-6">
                <h3 className="text-sm font-bold mb-4">Registered Users</h3>
                <div className="divide-y divide-neutral-100">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="py-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-neutral-900">
                          {u.fullName || u.email}
                        </div>
                        <div className="text-neutral-500">{u.email}</div>
                      </div>
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase",
                          u.role === "admin"
                            ? "bg-black text-white"
                            : "bg-neutral-100 text-neutral-700"
                        )}
                      >
                        {u.role}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      <CandidateDrawer
        candidate={selectedCandidate}
        isAdmin={isAdmin}
        accessToken={session?.access_token}
        editHrStatus={editHrStatus}
        editHrNotes={editHrNotes}
        savingCandidate={savingCandidate}
        judgingCandidateId={judgingCandidateId}
        uploadingDriveId={uploadingDriveId}
        onClose={() => setSelectedCandidate(null)}
        onChangeStatus={setEditHrStatus}
        onChangeNotes={setEditHrNotes}
        onSaveDecision={handleSaveCandidateDecision}
        onRejudge={handleRejudgeCandidate}
        onUploadDrive={handleUploadCandidateDrive}
        onDelete={handleDeleteCandidate}
      />
    </div>
  );
}
