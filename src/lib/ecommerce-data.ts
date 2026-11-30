import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface EcommerceProduct {
  id?: number | string;
  name: string;
  category: string;
  price: number;
  stock_status: string;
  description: string;
  created_at?: string;
}

export interface EcommerceRefund {
  id?: number | string;
  refund_id: string;
  order_id: string;
  customer_name: string;
  refund_amount: number;
  reason: string;
  order_date?: string;
  created_at?: string;
}

const CONTEXT_DIR = path.join(process.cwd(), "src", "context", "ecommerce");

// Helper to convert Excel date number to ISO string
function excelDateToISO(serial: any): string {
  if (typeof serial === "number") {
    const utc_days = Math.floor(serial - 25569);
    const utc_value = utc_days * 86400;
    const date_info = new Date(utc_value * 1000);
    return date_info.toISOString().split("T")[0];
  }
  return String(serial || "");
}

// 1. Read Products from src/context/ecommerce/ecomerce.xlsx
export function readProductsFromExcel(): EcommerceProduct[] {
  const filePath = path.join(CONTEXT_DIR, "ecomerce.xlsx");
  if (!fs.existsSync(filePath)) {
    console.warn(`[EcommerceData] File not found: ${filePath}`);
    return [];
  }

  try {
    const fileBuffer = fs.readFileSync(filePath);
    const workbook = XLSX.read(fileBuffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

    const products: EcommerceProduct[] = [];
    for (const row of rawRows) {
      const nameKey = Object.keys(row).find((k) => /product\s*name/i.test(k) || /^name$/i.test(k));
      const catKey = Object.keys(row).find((k) => /category/i.test(k));
      const priceKey = Object.keys(row).find((k) => /price/i.test(k));
      const stockKey = Object.keys(row).find((k) => /stock/i.test(k));
      const descKey = Object.keys(row).find((k) => /desc/i.test(k));

      const name = nameKey ? String(row[nameKey] || "").trim() : "";
      if (!name) continue;

      const category = catKey ? String(row[catKey] || "").trim() : "General";
      const rawPrice = priceKey ? row[priceKey] : 0;
      const price = typeof rawPrice === "number" ? rawPrice : parseFloat(String(rawPrice).replace(/[^0-9.]/g, "")) || 0;
      const stock_status = stockKey ? String(row[stockKey] || "In stock").trim() : "In stock";
      const description = descKey ? String(row[descKey] || "").trim() : "";

      products.push({
        name,
        category,
        price,
        stock_status,
        description,
      });
    }
    return products;
  } catch (err) {
    console.error("[EcommerceData] Error reading ecomerce.xlsx:", err);
    return [];
  }
}

// 2. Read Refunds from src/context/ecommerce/Book1.xlsx
export function readRefundsFromExcel(): EcommerceRefund[] {
  const filePath = path.join(CONTEXT_DIR, "Book1.xlsx");
  if (!fs.existsSync(filePath)) {
    console.warn(`[EcommerceData] File not found: ${filePath}`);
    return [];
  }

  try {
    const fileBuffer = fs.readFileSync(filePath);
    const workbook = XLSX.read(fileBuffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

    const refunds: EcommerceRefund[] = [];
    for (const row of rawRows) {
      const refundIdKey = Object.keys(row).find((k) => /refund\s*id/i.test(k));
      const orderIdKey = Object.keys(row).find((k) => /order\s*id/i.test(k));
      const nameKey = Object.keys(row).find((k) => /customer/i.test(k));
      const amountKey = Object.keys(row).find((k) => /amount/i.test(k));
      const reasonKey = Object.keys(row).find((k) => /reason/i.test(k));
      const dateKey = Object.keys(row).find((k) => /date/i.test(k));

      const refund_id = refundIdKey ? String(row[refundIdKey] || "").trim() : "";
      if (!refund_id) continue;

      const order_id = orderIdKey ? String(row[orderIdKey] || "").trim() : "";
      const customer_name = nameKey ? String(row[nameKey] || "").trim() : "";
      const rawAmount = amountKey ? row[amountKey] : 0;
      const refund_amount = typeof rawAmount === "number" ? rawAmount : parseFloat(String(rawAmount).replace(/[^0-9.]/g, "")) || 0;
      const reason = reasonKey ? String(row[reasonKey] || "").trim() : "";
      const order_date = dateKey ? excelDateToISO(row[dateKey]) : undefined;

      refunds.push({
        refund_id,
        order_id,
        customer_name,
        refund_amount,
        reason,
        order_date,
      });
    }
    return refunds;
  } catch (err) {
    console.error("[EcommerceData] Error reading Book1.xlsx:", err);
    return [];
  }
}

// 3. Fetch Products: from Supabase with Excel fallback
export async function getProducts(): Promise<{ products: EcommerceProduct[]; source: "supabase" | "excel" }> {
  try {
    const { data, error } = await supabaseAdmin.from("products").select("*").order("id", { ascending: true });
    if (!error && data && data.length > 0) {
      return { products: data, source: "supabase" };
    }
  } catch (err) {
    // Table not created or error
  }
  return { products: readProductsFromExcel(), source: "excel" };
}

// 4. Fetch Refunds: from Supabase with Excel fallback
export async function getRefunds(): Promise<{ refunds: EcommerceRefund[]; source: "supabase" | "excel" }> {
  try {
    const { data, error } = await supabaseAdmin.from("refunds").select("*").order("id", { ascending: true });
    if (!error && data && data.length > 0) {
      return { refunds: data, source: "supabase" };
    }
  } catch (err) {
    // Table not created or error
  }
  return { refunds: readRefundsFromExcel(), source: "excel" };
}

// 5. Dump Data into Supabase
export async function dumpEcommerceDataToSupabase(): Promise<{
  success: boolean;
  productsInserted: number;
  refundsInserted: number;
  error?: string;
  sqlRequired?: boolean;
}> {
  const excelProducts = readProductsFromExcel();
  const excelRefunds = readRefundsFromExcel();

  let productsInserted = 0;
  let refundsInserted = 0;

  // Insert Products
  if (excelProducts.length > 0) {
    const { data, error } = await supabaseAdmin.from("products").upsert(
      excelProducts.map((p) => ({
        name: p.name,
        category: p.category,
        price: p.price,
        stock_status: p.stock_status,
        description: p.description,
      })),
      { onConflict: "name" }
    ).select();

    if (error) {
      // Check if table missing
      if (error.code === "42P01" || error.message.includes("relation") || error.message.includes("does not exist")) {
        return {
          success: false,
          productsInserted: 0,
          refundsInserted: 0,
          sqlRequired: true,
          error: "Table 'products' does not exist in Supabase yet. Please run the provided SQL in your Supabase SQL Editor first.",
        };
      }
      return { success: false, productsInserted: 0, refundsInserted: 0, error: `Products error: ${error.message}` };
    }
    productsInserted = data?.length || excelProducts.length;
  }

  // Insert Refunds
  if (excelRefunds.length > 0) {
    const { data, error } = await supabaseAdmin.from("refunds").upsert(
      excelRefunds.map((r) => ({
        refund_id: r.refund_id,
        order_id: r.order_id,
        customer_name: r.customer_name,
        refund_amount: r.refund_amount,
        reason: r.reason,
        order_date: r.order_date || new Date().toISOString(),
      })),
      { onConflict: "refund_id" }
    ).select();

    if (error) {
      if (error.code === "42P01" || error.message.includes("relation") || error.message.includes("does not exist")) {
        return {
          success: false,
          productsInserted,
          refundsInserted: 0,
          sqlRequired: true,
          error: "Table 'refunds' does not exist in Supabase yet. Please run the provided SQL in your Supabase SQL Editor first.",
        };
      }
      return { success: false, productsInserted, refundsInserted: 0, error: `Refunds error: ${error.message}` };
    }
    refundsInserted = data?.length || excelRefunds.length;
  }

  return {
    success: true,
    productsInserted,
    refundsInserted,
  };
}
