import { NextResponse } from "next/server";
import { getProducts, EcommerceProduct } from "@/lib/ecommerce-data";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUserRole } from "@/lib/supabase/client";

async function verifyAdmin(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isAdmin: false };
  }
  const token = authHeader.replace("Bearer ", "").trim();
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  return { isAdmin: !!user && getUserRole(user) === "admin" };
}

// GET: List products
export async function GET() {
  try {
    const data = await getProducts();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Add new product (admin only)
export async function POST(req: Request) {
  try {
    const auth = await verifyAdmin(req);
    if (!auth.isAdmin) {
      return NextResponse.json({ error: "Admin role required to add products" }, { status: 403 });
    }

    const body: EcommerceProduct = await req.json();
    const { name, category, price, stock_status, description } = body;

    if (!name || price === undefined) {
      return NextResponse.json({ error: "Product name and price are required" }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from("products")
      .insert([
        {
          name: name.trim(),
          category: category?.trim() || "General",
          price: Number(price),
          stock_status: stock_status?.trim() || "In stock",
          description: description?.trim() || "",
        },
      ])
      .select();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, product: data[0] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE: Delete product (admin only)
export async function DELETE(req: Request) {
  try {
    const auth = await verifyAdmin(req);
    if (!auth.isAdmin) {
      return NextResponse.json({ error: "Admin role required to delete products" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("id");
    const productName = searchParams.get("name");

    if (!productId && !productName) {
      return NextResponse.json({ error: "Product id or name is required" }, { status: 400 });
    }

    let query = supabaseAdmin.from("products").delete();
    if (productId) {
      query = query.eq("id", productId);
    } else if (productName) {
      query = query.eq("name", productName);
    }

    const { error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Product deleted" });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
