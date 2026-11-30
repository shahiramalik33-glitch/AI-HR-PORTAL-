import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const { email, password, fullName } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    // Check existing users count. If 0 users, first user becomes 'admin'
    const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 });
    const isFirstUser = !usersData || usersData.users.length === 0;
    const assignedRole = isFirstUser ? "admin" : "viewer";

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        role: assignedRole,
        full_name: fullName || "",
      },
      app_metadata: {
        role: assignedRole,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      role: assignedRole,
      message: isFirstUser
        ? "Account created as Administrator (initial setup)"
        : "Account created as Viewer",
      user: {
        id: data.user.id,
        email: data.user.email,
        role: assignedRole,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to register" }, { status: 500 });
  }
}
