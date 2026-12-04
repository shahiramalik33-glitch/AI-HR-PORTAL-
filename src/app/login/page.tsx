"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { integralCF } from "@/styles/fonts";
import { cn } from "@/lib/utils";
import { LogIn, Shield, Eye, AlertCircle, Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { signIn, user, role } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { error: signInError } = await signIn(email, password);
      if (signInError) {
        setError(signInError.message || "Failed to sign in. Please check your credentials.");
      } else {
        router.push("/admin");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <main className="max-w-md mx-auto my-16 px-4 text-center">
        <div className="bg-white p-8 rounded-2xl border border-neutral-200 shadow-sm">
          <div className="w-14 h-14 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-7 h-7" />
          </div>
          <h2 className={cn("text-2xl font-bold mb-2", integralCF.className)}>
            Already Signed In
          </h2>
          <p className="text-neutral-600 text-sm mb-4">
            Signed in as <strong className="text-black">{user.email}</strong>
          </p>
          <div className="inline-block mb-6 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-black text-white">
            Role: {role}
          </div>
          <div className="flex flex-col gap-3">
            {role === "admin" && (
              <Link
                href="/admin"
                className="w-full bg-black hover:bg-neutral-800 text-white py-3 rounded-full text-sm font-medium transition-colors"
              >
                Go to Admin HR Portal
              </Link>
            )}
            <Link
              href="/"
              className="w-full border border-neutral-300 hover:bg-neutral-50 text-neutral-800 py-3 rounded-full text-sm font-medium transition-colors"
            >
              Back to Careers Portal
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto my-12 px-4">
      <div className="bg-white p-8 rounded-2xl border border-neutral-200 shadow-sm">
        <div className="text-center mb-8">
          <h1 className={cn("text-3xl font-bold mb-2 tracking-wide", integralCF.className)}>
            SIGN IN
          </h1>
          <p className="text-sm text-neutral-500">
            Sign in to access the HR Portal &amp; Candidate Dashboard
          </p>
        </div>

        {/* Roles information badge */}
        <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5 mb-6 text-xs text-neutral-600 space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
            <Shield className="w-4 h-4 text-black" />
            <span>Role-Based Authentication:</span>
          </div>
          <p>
            • <strong className="text-black">Admin:</strong> Can create new users & manage roles.
          </p>
          <p>
            • <strong className="text-black">Viewer:</strong> Read-only access to view open jobs &amp; candidate evaluations.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-neutral-400 hover:text-neutral-600 text-xs"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-black hover:bg-neutral-800 disabled:bg-neutral-300 text-white py-3 rounded-full font-medium text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                Sign In
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-neutral-100 text-center text-xs text-neutral-500">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-black font-semibold hover:underline">
            Register here
          </Link>
        </div>
      </div>
    </main>
  );
}
