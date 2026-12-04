import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUserRole, UserRole } from "@/lib/supabase/client";

export async function verifyCaller(req: Request): Promise<{
  authenticated: boolean;
  isAdmin: boolean;
  role: UserRole | null;
  userId?: string;
  email?: string;
  error?: string;
}> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      authenticated: false,
      isAdmin: false,
      role: null,
      error: "Authentication required",
    };
  }

  const token = authHeader.replace("Bearer ", "").trim();
  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(token);

  if (error || !user) {
    return {
      authenticated: false,
      isAdmin: false,
      role: null,
      error: "Invalid or expired session token",
    };
  }

  const role = getUserRole(user);
  return {
    authenticated: true,
    isAdmin: role === "admin",
    role,
    userId: user.id,
    email: user.email,
  };
}
