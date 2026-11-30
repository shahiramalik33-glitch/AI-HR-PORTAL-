"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { integralCF } from "@/styles/fonts";
import { cn } from "@/lib/utils";
import {
  ShieldAlert,
  UserPlus,
  Users,
  ShieldCheck,
  Eye,
  Trash2,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  LogIn,
} from "lucide-react";

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "viewer";
  createdAt: string;
  lastSignInAt: string | null;
}

export default function AdminUsersPage() {
  const { user, session, role, isAdmin, loading: authLoading } = useAuth();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // New user form state
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "viewer">("viewer");

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const fetchUsers = async () => {
    if (!session?.access_token) return;
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/admin/users", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch users");
      }
      setUsers(data.users || []);
    } catch (err: any) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (isAdmin && session?.access_token) {
      fetchUsers();
    }
  }, [isAdmin, session]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setActionLoading(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          fullName: newFullName,
          role: newRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create user");
      }

      setFeedback({
        type: "success",
        message: `User ${newEmail} created successfully as ${newRole.toUpperCase()}!`,
      });

      // Reset form
      setNewEmail("");
      setNewPassword("");
      setNewFullName("");
      setNewRole("viewer");

      // Refresh list
      fetchUsers();
    } catch (err: any) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    if (userId === user?.id) {
      alert("You cannot delete your own currently signed-in account.");
      return;
    }

    if (!confirm(`Are you sure you want to delete user ${email}?`)) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/users?userId=${userId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete user");
      }

      setFeedback({ type: "success", message: `User ${email} deleted.` });
      fetchUsers();
    } catch (err: any) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  // Permission Check: If not logged in
  if (!user) {
    return (
      <main className="max-w-xl mx-auto my-16 px-4">
        <div className="bg-white p-8 rounded-2xl border border-neutral-200 text-center shadow-sm">
          <div className="w-14 h-14 bg-neutral-100 text-neutral-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <LogIn className="w-7 h-7" />
          </div>
          <h1 className={cn("text-2xl font-bold mb-2", integralCF.className)}>
            Authentication Required
          </h1>
          <p className="text-sm text-neutral-600 mb-6">
            You must be logged in with an <strong className="text-black">Admin</strong> role to access user management.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="bg-black hover:bg-neutral-800 text-white px-6 py-2.5 rounded-full text-sm font-medium transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="border border-neutral-300 hover:bg-neutral-50 px-6 py-2.5 rounded-full text-sm font-medium transition-colors"
            >
              Register
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Permission Check: If logged in as VIEWER
  if (!isAdmin) {
    return (
      <main className="max-w-2xl mx-auto my-16 px-4">
        <div className="bg-white p-8 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm text-center">
          <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="inline-block mb-3 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
            Role: Viewer (Read-Only)
          </div>
          <h1 className={cn("text-2xl font-bold mb-2 text-neutral-900", integralCF.className)}>
            Viewer Access Only
          </h1>
          <p className="text-sm text-neutral-600 max-w-lg mx-auto mb-6 leading-relaxed">
            Your current account (<strong>{user.email}</strong>) has the <strong>Viewer</strong> role. Viewers can view the e-commerce store and catalog, but <strong>cannot create, edit, or manage users</strong>. Only users with the <strong>Admin</strong> role have permission to create users.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/"
              className="bg-black hover:bg-neutral-800 text-white px-6 py-2.5 rounded-full text-sm font-medium transition-colors"
            >
              Back to Store
            </Link>
            <Link
              href="/login"
              className="border border-neutral-300 hover:bg-white text-neutral-800 px-6 py-2.5 rounded-full text-sm font-medium transition-colors"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // ADMIN VIEW
  return (
    <main className="max-w-6xl mx-auto my-10 px-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className={cn("text-2xl sm:text-3xl font-bold", integralCF.className)}>
              USER MANAGEMENT
            </h1>
            <span className="px-2.5 py-0.5 bg-black text-white text-[11px] font-bold rounded-full uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-yellow-400" />
              Admin
            </span>
          </div>
          <p className="text-sm text-neutral-500">
            Create new users, assign roles (Admin vs. Viewer), and manage platform accounts.
          </p>
        </div>

        <button
          onClick={fetchUsers}
          disabled={loadingUsers}
          className="self-start sm:self-center flex items-center gap-2 text-xs font-medium border border-neutral-300 hover:bg-neutral-50 px-4 py-2 rounded-full transition-colors"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loadingUsers && "animate-spin")} />
          Refresh Users
        </button>
      </div>

      {feedback && (
        <div
          className={cn(
            "mb-6 p-4 rounded-xl text-sm flex items-start gap-2.5 border",
            feedback.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form: Create User */}
        <div className="lg:col-span-1">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm sticky top-6">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-neutral-100">
              <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center">
                <UserPlus className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">Create New User</h2>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. Alice Smith"
                  className="w-full px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Select Role *
                </label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setNewRole("viewer")}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all",
                      newRole === "viewer"
                        ? "border-black bg-neutral-900 text-white shadow-sm"
                        : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100"
                    )}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs">
                      <Eye className="w-3.5 h-3.5" />
                      Viewer
                    </div>
                    <p className="text-[10px] mt-1 opacity-80">
                      Can only view products
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewRole("admin")}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all",
                      newRole === "admin"
                        ? "border-black bg-neutral-900 text-white shadow-sm"
                        : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100"
                    )}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs">
                      <ShieldCheck className="w-3.5 h-3.5 text-yellow-400" />
                      Admin
                    </div>
                    <p className="text-[10px] mt-1 opacity-80">
                      Can create users & roles
                    </p>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full mt-2 bg-black hover:bg-neutral-800 disabled:bg-neutral-300 text-white py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating User...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Create User
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Users Table */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-neutral-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-neutral-700" />
                <h2 className="text-base font-bold text-neutral-900">
                  Registered Accounts ({users.length})
                </h2>
              </div>
            </div>

            {loadingUsers ? (
              <div className="p-12 text-center text-neutral-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                <p className="text-xs">Loading users from Supabase...</p>
              </div>
            ) : users.length === 0 ? (
              <div className="p-12 text-center text-neutral-400">
                <p className="text-sm">No users found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-100">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3 hidden sm:table-cell">Created</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-neutral-50/50 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-neutral-900">
                            {u.fullName || "—"}
                          </div>
                          <div className="text-xs text-neutral-500 font-mono">
                            {u.email}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          {u.role === "admin" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-neutral-900 text-white">
                              <ShieldCheck className="w-3 h-3 text-yellow-400" />
                              ADMIN
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
                              <Eye className="w-3 h-3 text-neutral-500" />
                              VIEWER
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-xs text-neutral-500 hidden sm:table-cell">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <button
                            onClick={() => handleDeleteUser(u.id, u.email)}
                            disabled={actionLoading || u.id === user?.id}
                            title={u.id === user?.id ? "Cannot delete yourself" : "Delete user"}
                            className="text-neutral-400 hover:text-red-600 disabled:opacity-30 disabled:hover:text-neutral-400 p-1.5 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
