"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function getScoreColor(score: number | null | undefined) {
  if (score === null || score === undefined) {
    return {
      stroke: "#d4d4d4",
      text: "text-neutral-500",
      bg: "bg-neutral-100 text-neutral-600 border-neutral-200",
      bar: "bg-neutral-300",
    };
  }
  if (score >= 80) {
    return {
      stroke: "#16a34a",
      text: "text-emerald-700",
      bg: "bg-emerald-50 text-emerald-800 border-emerald-200",
      bar: "bg-emerald-500",
    };
  }
  if (score >= 65) {
    return {
      stroke: "#2563eb",
      text: "text-blue-700",
      bg: "bg-blue-50 text-blue-800 border-blue-200",
      bar: "bg-blue-500",
    };
  }
  if (score >= 45) {
    return {
      stroke: "#d97706",
      text: "text-amber-700",
      bg: "bg-amber-50 text-amber-800 border-amber-200",
      bar: "bg-amber-500",
    };
  }
  return {
    stroke: "#dc2626",
    text: "text-red-700",
    bg: "bg-red-50 text-red-800 border-red-200",
    bar: "bg-red-500",
  };
}

export function getHrStatusStyle(status: string) {
  switch (status) {
    case "hired":
      return "bg-emerald-600 text-white border-emerald-600";
    case "shortlisted":
      return "bg-blue-600 text-white border-blue-600";
    case "interview":
      return "bg-violet-600 text-white border-violet-600";
    case "rejected":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-neutral-100 text-neutral-700 border-neutral-200";
  }
}

export function getInitials(name: string): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ScoreGauge({
  score,
  size = 76,
}: {
  score: number | null | undefined;
  size?: number;
}) {
  const numeric = typeof score === "number" ? Math.max(0, Math.min(100, score)) : 0;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (numeric / 100) * circumference;
  const palette = getScoreColor(score);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5e5e5"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={score !== null && score !== undefined ? offset : circumference}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("text-lg font-bold leading-none", palette.text)}>
          {score !== null && score !== undefined ? score : "—"}
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-wider text-neutral-400 mt-0.5">
          / 100
        </span>
      </div>
    </div>
  );
}
