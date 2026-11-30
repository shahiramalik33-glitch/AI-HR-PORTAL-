import { createClient } from "@supabase/supabase-js";

export type UserRole = "admin" | "viewer";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://exqxzgywbutshkqcxzqd.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV4cXh6Z3l3YnV0c2hrcWN4enFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDE4MzcsImV4cCI6MjExMTYxNzgzN30.nhNJcH4Db5un3NTlWvf4I7-dWJpbpjklBOHBrmZYm4A";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export function getUserRole(user: any): UserRole {
  if (!user) return "viewer";
  const role = user.app_metadata?.role || user.user_metadata?.role;
  return role === "admin" ? "admin" : "viewer";
}
