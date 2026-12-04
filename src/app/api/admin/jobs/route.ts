import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyCaller } from "@/lib/auth-helper";
import { getJobs, seedDefaultJobs } from "@/lib/hr-data";

export async function GET() {
  try {
    const result = await getJobs(false);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to fetch jobs" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required to manage jobs" },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (body.action === "seed") {
      const seeded = await seedDefaultJobs();
      if (!seeded.success) {
        return NextResponse.json({ error: seeded.error }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        message:
          seeded.inserted > 0
            ? `Seeded ${seeded.inserted} default job postings into Supabase!`
            : "Jobs table already contains postings.",
      });
    }

    const {
      title,
      department,
      location,
      employment_type,
      salary_range,
      experience_level,
      required_skills,
      description,
      status,
    } = body;

    if (!title || !description) {
      return NextResponse.json(
        { error: "Job title and description are required" },
        { status: 400 }
      );
    }

    const skillsArray = Array.isArray(required_skills)
      ? required_skills
      : String(required_skills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    const { data, error } = await supabaseAdmin
      .from("jobs")
      .insert([
        {
          title: String(title).trim(),
          department: String(department || "Engineering").trim(),
          location: String(location || "Remote").trim(),
          employment_type: String(employment_type || "Full-time").trim(),
          salary_range: String(salary_range || "Competitive").trim(),
          experience_level: String(experience_level || "Mid-Senior").trim(),
          required_skills: skillsArray,
          description: String(description).trim(),
          status: status || "open",
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, job: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to create job" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required to update jobs" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { id, status } = body;
    if (!id) {
      return NextResponse.json({ error: "Job id is required" }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from("jobs")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, job: data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await verifyCaller(req);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: auth.error || "Admin role required to delete jobs" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Job id is required" }, { status: 400 });
    }

    const { error } = await supabaseAdmin.from("jobs").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
