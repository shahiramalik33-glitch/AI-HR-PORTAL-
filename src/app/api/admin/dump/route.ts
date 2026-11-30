import { NextResponse } from "next/server";
import {
  dumpEcommerceDataToSupabase,
  readProductsFromExcel,
  readRefundsFromExcel,
  getProducts,
  getRefunds,
} from "@/lib/ecommerce-data";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUserRole } from "@/lib/supabase/client";

async function verifyAdmin(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isAdmin: false, error: "Unauthorized" };
  }
  const token = authHeader.replace("Bearer ", "").trim();
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  if (!user || getUserRole(user) !== "admin") {
    return { isAdmin: false, error: "Admin role required to perform data dump" };
  }
  return { isAdmin: true, user };
}

// GET: Preview Excel and Supabase counts
export async function GET() {
  const excelProducts = readProductsFromExcel();
  const excelRefunds = readRefundsFromExcel();
  const supabaseProducts = await getProducts();
  const supabaseRefunds = await getRefunds();

  return NextResponse.json({
    excel: {
      productsCount: excelProducts.length,
      refundsCount: excelRefunds.length,
      products: excelProducts,
      refunds: excelRefunds,
    },
    live: {
      productsCount: supabaseProducts.products.length,
      productsSource: supabaseProducts.source,
      refundsCount: supabaseRefunds.refunds.length,
      refundsSource: supabaseRefunds.source,
    },
  });
}

// POST: Execute dump to Supabase
export async function POST(req: Request) {
  const authCheck = await verifyAdmin(req);
  if (!authCheck.isAdmin) {
    return NextResponse.json({ error: authCheck.error }, { status: 403 });
  }

  const result = await dumpEcommerceDataToSupabase();
  if (!result.success) {
    return NextResponse.json(
      {
        error: result.error,
        sqlRequired: result.sqlRequired,
        hint: "Run the SQL schema in your Supabase SQL editor (available in supabase-schema.sql) to create the tables, then retry the dump.",
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    success: true,
    message: `Dump completed! Inserted/Updated ${result.productsInserted} products and ${result.refundsInserted} refunds in Supabase.`,
    productsInserted: result.productsInserted,
    refundsInserted: result.refundsInserted,
  });
}
