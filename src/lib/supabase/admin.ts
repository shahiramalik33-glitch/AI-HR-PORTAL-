import { createClient } from "@supabase/supabase-js";
import { UserRole } from "./client";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://exqxzgywbutshkqcxzqd.supabase.co";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV4cXh6Z3l3YnV0c2hrcWN4enFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NjA0MTgzNywiZXhwIjoyMTExNjE3ODM3fQ.rgChHK5izZKi2yb3hSc2qdG-sChAbOoRZLVNXvNsi2w";

// Admin client with full service_role privileges
export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export interface CreateUserData {
  email: string;
  password: string;
  fullName?: string;
  role: UserRole;
}
