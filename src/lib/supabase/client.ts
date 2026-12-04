import { createClient } from "@supabase/supabase-js";

export type UserRole = "admin" | "viewer";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rvttsvvttibefirbzqrr.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export function getUserRole(user: any): UserRole {
  if (!user) return "viewer";
  const role = user.app_metadata?.role || user.user_metadata?.role;
  return role === "admin" ? "admin" : "viewer";
}
