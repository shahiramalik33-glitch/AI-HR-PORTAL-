import { createClient } from "@supabase/supabase-js";
import { UserRole } from "./client";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rvttsvvttibefirbzqrr.supabase.co";
const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder-service-role-key";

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
