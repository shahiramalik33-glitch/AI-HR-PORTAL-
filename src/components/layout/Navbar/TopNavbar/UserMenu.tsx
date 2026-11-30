"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { ShieldCheck, Eye, LogOut, User as UserIcon, Users, ChevronDown, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";

export default function UserMenu() {
  const { user, role, isAdmin, signOut, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (loading) {
    return (
      <div className="p-1 opacity-50">
        <Image
          priority
          src="/icons/user.svg"
          height={22}
          width={22}
          alt="user"
          className="max-w-[22px] max-h-[22px]"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1.5 p-1 rounded-full hover:bg-neutral-100 transition-colors"
          aria-label="User account"
        >
          <Image
            priority
            src="/icons/user.svg"
            height={22}
            width={22}
            alt="user"
            className="max-w-[22px] max-h-[22px]"
          />
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-neutral-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-4 py-2 border-b border-neutral-100 text-xs text-neutral-500 font-medium">
              Authentication
            </div>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              <LogIn className="w-4 h-4 text-black" />
              Sign In
            </Link>
            <Link
              href="/signup"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              <UserIcon className="w-4 h-4 text-black" />
              Register
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 p-1 rounded-full hover:bg-neutral-100 transition-colors"
        aria-label="User account menu"
      >
        <div className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center text-xs font-bold">
          {user.email ? user.email.charAt(0).toUpperCase() : "U"}
        </div>
        <span
          className={cn(
            "text-[10px] font-bold px-1.5 py-0.5 rounded uppercase hidden sm:inline-block",
            isAdmin
              ? "bg-black text-white"
              : "bg-neutral-100 text-neutral-700 border border-neutral-200"
          )}
        >
          {role}
        </span>
        <ChevronDown className="w-3 h-3 text-neutral-500 hidden sm:block" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-neutral-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-4 py-2.5 border-b border-neutral-100">
            <div className="text-[11px] text-neutral-400 uppercase font-semibold">
              Signed in as
            </div>
            <div className="text-xs font-bold text-neutral-900 truncate">
              {user.email}
            </div>
            <div className="mt-1.5">
              {isAdmin ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black text-white">
                  <ShieldCheck className="w-3 h-3 text-yellow-400" />
                  ADMIN (Can create users)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
                  <Eye className="w-3 h-3 text-neutral-500" />
                  VIEWER (View only)
                </span>
              )}
            </div>
          </div>

          <div className="py-1 border-b border-neutral-100">
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              {isAdmin ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-black" />
                  Admin Dashboard
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 text-black" />
                  Dashboard (View Only)
                </>
              )}
            </Link>
          </div>

          <div className="py-1">
            <button
              onClick={async () => {
                setOpen(false);
                await signOut();
              }}
              className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors text-left"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
