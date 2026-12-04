import { createClient } from "@supabase/supabase-js";

export type UserRole = "admin" | "viewer";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rvttsvvttibefirbzqrr.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2dHRzdnZ0dGliZWZpcmJ6cXJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMjA1MDEsImV4cCI6MjExMTg5NjUwMX0.VeGMFdW833WqNxByLUMRrfpa8ivuyeHpz8oNbrseapM";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export function getUserRole(user: any): UserRole {
  if (!user) return "viewer";
  const role = user.app_metadata?.role || user.user_metadata?.role;
  return role === "admin" ? "admin" : "viewer";
}
