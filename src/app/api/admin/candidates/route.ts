import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyCaller } from "@/lib/auth-helper";
import { getCandidates } from "@/lib/hr-data";

export async function GET(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.authenticated) {
      return NextResponse.json(
        { error: auth.error || "Sign in required to view candidates" },
        { status: 401 }
      );
    }

    const result = await getCandidates();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to load candidates" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required to update candidates" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { id, hr_status, hr_notes } = body;

    if (!id) {
      return NextResponse.json(
        { error: "Candidate id is required" },
        { status: 400 }
      );
    }

    const updateFields: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (hr_status !== undefined) updateFields.hr_status = hr_status;
    if (hr_notes !== undefined) updateFields.hr_notes = hr_notes;

    const { data, error } = await supabaseAdmin
      .from("candidates")
      .update(updateFields)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, candidate: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update candidate" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required to delete candidates" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Candidate id is required" },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from("candidates")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to delete candidate" },
      { status: 500 }
    );
  }
}
