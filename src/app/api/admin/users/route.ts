import { NextResponse } from "next/server";
import { supabaseAdmin, CreateUserData } from "@/lib/supabase/admin";
import { getUserRole } from "@/lib/supabase/client";

async function verifyAdminCaller(req: Request): Promise<{ isAdmin: boolean; error?: string }> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    // Check if system has no users yet (bootstrap scenario)
    const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 });
    if (!usersData || usersData.users.length === 0) {
      return { isAdmin: true }; // allow initial setup
    }
    return { isAdmin: false, error: "Missing or invalid authorization header" };
  }

  const token = authHeader.replace("Bearer ", "").trim();
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

  if (error || !user) {
    return { isAdmin: false, error: "Invalid session token" };
  }

  const role = getUserRole(user);
  if (role !== "admin") {
    return { isAdmin: false, error: "Access denied: 'admin' role required to perform this action. Your role is 'viewer'." };
  }

  return { isAdmin: true };
}

// GET: List all users (admin only)
export async function GET(req: Request) {
  try {
    const authCheck = await verifyAdminCaller(req);
    if (!authCheck.isAdmin) {
      return NextResponse.json({ error: authCheck.error }, { status: 403 });
    }

    const { data, error } = await supabaseAdmin.auth.admin.listUsers();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const formattedUsers = (data?.users || []).map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.user_metadata?.full_name || u.user_metadata?.name || "",
      role: getUserRole(u),
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at,
    }));

    return NextResponse.json({ users: formattedUsers });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to list users" }, { status: 500 });
  }
}

// POST: Create a new user with specific role (admin only)
export async function POST(req: Request) {
  try {
    const authCheck = await verifyAdminCaller(req);
    if (!authCheck.isAdmin) {
      return NextResponse.json({ error: authCheck.error }, { status: 403 });
    }

    const body: CreateUserData = await req.json();
    const { email, password, fullName, role } = body;

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const targetRole = role === "admin" ? "admin" : "viewer";

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        role: targetRole,
        full_name: fullName || "",
      },
      app_metadata: {
        role: targetRole,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `User created successfully with role: ${targetRole}`,
      user: {
        id: data.user.id,
        email: data.user.email,
        role: targetRole,
        fullName: data.user.user_metadata?.full_name || "",
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create user" }, { status: 500 });
  }
}

// DELETE: Remove a user (admin only)
export async function DELETE(req: Request) {
  try {
    const authCheck = await verifyAdminCaller(req);
    if (!authCheck.isAdmin) {
      return NextResponse.json({ error: authCheck.error }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "userId parameter is required" }, { status: 400 });
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "User deleted successfully" });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete user" }, { status: 500 });
  }
}
