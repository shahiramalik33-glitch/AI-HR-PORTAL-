import { NextResponse } from "next/server";
import { getRefunds } from "@/lib/ecommerce-data";

export async function GET() {
  try {
    const data = await getRefunds();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
