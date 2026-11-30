"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { integralCF } from "@/styles/fonts";
import { cn } from "@/lib/utils";
import {
  Package,
  Receipt,
  Users,
  Database,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  Plus,
  Trash2,
  RefreshCw,
  Copy,
  ExternalLink,
  Loader2,
  DollarSign,
  ShoppingBag,
  ShieldAlert,
  LogIn,
} from "lucide-react";

interface ProductItem {
  id?: number | string;
  name: string;
  category: string;
  price: number;
  stock_status: string;
  description: string;
}

interface RefundItem {
  id?: number | string;
  refund_id: string;
  order_id: string;
  customer_name: string;
  refund_amount: number;
  reason: string;
  order_date?: string;
}

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "viewer";
  createdAt: string;
  lastSignInAt: string | null;
}

const SQL_SCHEMA = `-- Copy & Paste this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/exqxzgywbutshkqcxzqd/sql/new

CREATE TABLE IF NOT EXISTS public.products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  price NUMERIC NOT NULL DEFAULT 0,
  stock_status TEXT DEFAULT 'In stock',
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on products" ON public.products;
CREATE POLICY "Allow all on products" ON public.products FOR ALL USING (true);

CREATE TABLE IF NOT EXISTS public.refunds (
  id BIGSERIAL PRIMARY KEY,
  refund_id TEXT UNIQUE NOT NULL,
  order_id TEXT NOT NULL,
  customer_name TEXT,
  refund_amount NUMERIC NOT NULL DEFAULT 0,
  reason TEXT,
  order_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on refunds" ON public.refunds;
CREATE POLICY "Allow all on refunds" ON public.refunds FOR ALL USING (true);`;

export default function AdminDashboardPage() {
  const { user, session, role, isAdmin, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<"products" | "refunds" | "sync" | "users">("products");

  // Data states
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [productsSource, setProductsSource] = useState<string>("excel");
  const [refunds, setRefunds] = useState<RefundItem[]>([]);
  const [refundsSource, setRefundsSource] = useState<string>("excel");
  const [users, setUsers] = useState<ManagedUser[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [dumpLoading, setDumpLoading] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [notification, setNotification] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  // New Product Modal/Form State
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProductName, setNewProductName] = useState("");
  const [newProductCategory, setNewProductCategory] = useState("T-shirt");
  const [newProductPrice, setNewProductPrice] = useState("");
  const [newProductStock, setNewProductStock] = useState("In stock");
  const [newProductDesc, setNewProductDesc] = useState("");
  const [addProductLoading, setAddProductLoading] = useState(false);

  // New User Form State
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "viewer">("viewer");
  const [createUserLoading, setCreateUserLoading] = useState(false);

  // Fetch Products & Refunds
  const loadEcommerceData = async () => {
    setLoadingData(true);
    try {
      const [prodRes, refRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/admin/refunds"),
      ]);

      const prodData = await prodRes.json();
      const refData = await refRes.json();

      setProducts(prodData.products || []);
      setProductsSource(prodData.source || "excel");
      setRefunds(refData.refunds || []);
      setRefundsSource(refData.source || "excel");
    } catch (err: any) {
      console.error("Failed to load ecommerce data:", err);
    } finally {
      setLoadingData(false);
    }
  };

  // Fetch Users (if admin)
  const loadUsers = async () => {
    if (!session?.access_token || !isAdmin) return;
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users || []);
      }
    } catch (err) {
      console.error("Failed to load users:", err);
    }
  };

  useEffect(() => {
    loadEcommerceData();
    if (isAdmin && session?.access_token) {
      loadUsers();
    }
  }, [isAdmin, session]);

  // Execute Dump to Supabase
  const handleDumpToSupabase = async () => {
    if (!isAdmin) {
      setNotification({ type: "error", message: "Only administrators can trigger the data dump." });
      return;
    }
    setDumpLoading(true);
    setNotification(null);

    try {
      const res = await fetch("/api/admin/dump", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to dump data to Supabase");
      }

      setNotification({
        type: "success",
        message: data.message || "Data dumped into Supabase successfully!",
      });

      loadEcommerceData();
    } catch (err: any) {
      setNotification({
        type: "error",
        message: err.message || "Failed to dump data. Ensure tables exist in Supabase.",
      });
    } finally {
      setDumpLoading(false);
    }
  };

  // Handle Add Product
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setAddProductLoading(true);

    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          name: newProductName,
          category: newProductCategory,
          price: parseFloat(newProductPrice) || 0,
          stock_status: newProductStock,
          description: newProductDesc,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add product");

      setNotification({ type: "success", message: `Product "${newProductName}" added!` });
      setShowAddProduct(false);
      setNewProductName("");
      setNewProductPrice("");
      setNewProductDesc("");
      loadEcommerceData();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setAddProductLoading(false);
    }
  };

  // Handle Create User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setCreateUserLoading(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          fullName: newFullName,
          role: newUserRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user");

      setNotification({
        type: "success",
        message: `User ${newEmail} created successfully as ${newUserRole.toUpperCase()}!`,
      });

      setNewEmail("");
      setNewPassword("");
      setNewFullName("");
      setNewUserRole("viewer");
      loadUsers();
    } catch (err: any) {
      setNotification({ type: "error", message: err.message });
    } finally {
      setCreateUserLoading(false);
    }
  };

  // Copy SQL Schema
  const handleCopySql = () => {
    navigator.clipboard.writeText(SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto my-16 px-4 text-center">
        <div className="bg-white p-8 rounded-2xl border border-neutral-200 shadow-sm">
          <div className="w-14 h-14 bg-neutral-100 text-neutral-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <LogIn className="w-7 h-7" />
          </div>
          <h1 className={cn("text-2xl font-bold mb-2", integralCF.className)}>
            DASHBOARD ACCESS
          </h1>
          <p className="text-sm text-neutral-600 mb-6">
            Sign in to view product inventory, order refunds, and manage platform roles.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="bg-black hover:bg-neutral-800 text-white px-6 py-2.5 rounded-full text-sm font-medium transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="border border-neutral-300 hover:bg-neutral-50 px-6 py-2.5 rounded-full text-sm font-medium transition-colors"
            >
              Register
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const totalRefundAmount = refunds.reduce((acc, r) => acc + (Number(r.refund_amount) || 0), 0);

  return (
    <main className="max-w-7xl mx-auto my-8 px-4 sm:px-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className={cn("text-2xl sm:text-3xl font-bold tracking-wide", integralCF.className)}>
              ECOMMERCE DASHBOARD
            </h1>
            {isAdmin ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-black text-white">
                <ShieldCheck className="w-3.5 h-3.5 text-yellow-400" />
                ADMIN
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
                <Eye className="w-3.5 h-3.5 text-neutral-500" />
                VIEWER (Read-Only)
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Connected to Supabase Project: <strong className="font-mono text-neutral-800">exqxzgywbutshkqcxzqd</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadEcommerceData}
            disabled={loadingData}
            className="flex items-center gap-2 text-xs font-medium border border-neutral-300 hover:bg-neutral-50 px-3.5 py-2 rounded-full transition-colors"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loadingData && "animate-spin")} />
            Refresh Data
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveTab("sync")}
              className="flex items-center gap-2 text-xs font-medium bg-black hover:bg-neutral-800 text-white px-4 py-2 rounded-full transition-colors"
            >
              <Database className="w-3.5 h-3.5 text-yellow-400" />
              Supabase Sync Hub
            </button>
          )}
        </div>
      </div>

      {/* Viewer Notice Banner */}
      {!isAdmin && (
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-amber-900 text-xs sm:text-sm">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Viewer Mode Active:</strong> You are signed in as a Viewer. You can view all live inventory products and refunds data. Modifying data or dumping tables is restricted to the Administrator role.
          </div>
        </div>
      )}

      {/* Notification Banner */}
      {notification && (
        <div
          className={cn(
            "mt-6 p-4 rounded-2xl text-xs sm:text-sm flex items-start gap-3 border",
            notification.type === "success"
              ? "bg-green-50 border-green-200 text-green-900"
              : notification.type === "error"
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-blue-50 border-blue-200 text-blue-900"
          )}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Catalog Products</span>
            <Package className="w-4 h-4 text-black" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">{products.length}</div>
          <div className="text-[11px] text-neutral-400 mt-1 flex items-center gap-1">
            <span>Source:</span>
            <span className={cn("font-medium", productsSource === "supabase" ? "text-green-600" : "text-amber-600")}>
              {productsSource === "supabase" ? "Supabase Live" : "src/context/ecommerce"}
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Refund Requests</span>
            <Receipt className="w-4 h-4 text-black" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">{refunds.length}</div>
          <div className="text-[11px] text-neutral-400 mt-1">
            Total refunded: <strong className="text-neutral-700">${totalRefundAmount}</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Registered Users</span>
            <Users className="w-4 h-4 text-black" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">{isAdmin ? users.length : "—"}</div>
          <div className="text-[11px] text-neutral-400 mt-1">
            {isAdmin ? "Supabase Auth accounts" : "Admin view only"}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Supabase Status</span>
            <Database className="w-4 h-4 text-green-600" />
          </div>
          <div className="text-sm font-bold text-neutral-900 flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse" />
            Connected
          </div>
          <div className="text-[11px] text-neutral-400 mt-1 truncate">
            {productsSource === "supabase" ? "Tables active & synced" : "Tables pending SQL init"}
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-neutral-200 mt-8 gap-2 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("products")}
          className={cn(
            "flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap",
            activeTab === "products"
              ? "border-black text-black"
              : "border-transparent text-neutral-500 hover:text-black"
          )}
        >
          <Package className="w-4 h-4" />
          Products Catalog ({products.length})
        </button>

        <button
          onClick={() => setActiveTab("refunds")}
          className={cn(
            "flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap",
            activeTab === "refunds"
              ? "border-black text-black"
              : "border-transparent text-neutral-500 hover:text-black"
          )}
        >
          <Receipt className="w-4 h-4" />
          Orders & Refunds ({refunds.length})
        </button>

        <button
          onClick={() => setActiveTab("sync")}
          className={cn(
            "flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap",
            activeTab === "sync"
              ? "border-black text-black"
              : "border-transparent text-neutral-500 hover:text-black"
          )}
        >
          <Database className="w-4 h-4" />
          Supabase Sync Hub
        </button>

        {isAdmin && (
          <button
            onClick={() => setActiveTab("users")}
            className={cn(
              "flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap",
              activeTab === "users"
                ? "border-black text-black"
                : "border-transparent text-neutral-500 hover:text-black"
            )}
          >
            <Users className="w-4 h-4" />
            Users & Roles ({users.length})
          </button>
        )}
      </div>

      {/* TAB CONTENT */}

      {/* 1. PRODUCTS TAB */}
      {activeTab === "products" && (
        <div className="mt-6 bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-neutral-900">Products Catalog</h3>
              <p className="text-xs text-neutral-500">
                Source: <strong className="font-semibold text-neutral-800">{productsSource === "supabase" ? "Supabase Database (public.products)" : "src/context/ecommerce/ecomerce.xlsx"}</strong>
              </p>
            </div>

            {isAdmin && (
              <button
                onClick={() => setShowAddProduct(!showAddProduct)}
                className="flex items-center gap-1.5 bg-black hover:bg-neutral-800 text-white text-xs font-semibold px-4 py-2 rounded-full transition-colors self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            )}
          </div>

          {/* Add Product Inline Form */}
          {showAddProduct && isAdmin && (
            <form onSubmit={handleAddProduct} className="p-5 bg-neutral-50 border-b border-neutral-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    placeholder="e.g. Vintage Leather Jacket"
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={newProductCategory}
                    onChange={(e) => setNewProductCategory(e.target.value)}
                    placeholder="e.g. T-shirt, Jeans, Jackets"
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(e.target.value)}
                    placeholder="99.00"
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Stock Status</label>
                  <select
                    value={newProductStock}
                    onChange={(e) => setNewProductStock(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  >
                    <option value="In stock">In stock</option>
                    <option value="Out of stock">Out of stock</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Description</label>
                <input
                  type="text"
                  value={newProductDesc}
                  onChange={(e) => setNewProductDesc(e.target.value)}
                  placeholder="e.g. Modern slim fit, premium cotton"
                  className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={addProductLoading}
                  className="bg-black hover:bg-neutral-800 disabled:bg-neutral-300 text-white text-xs font-semibold px-4 py-2 rounded-full transition-colors flex items-center gap-1.5"
                >
                  {addProductLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Save to Supabase
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-xs font-semibold px-4 py-2 rounded-full transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-100">
                <tr>
                  <th className="px-4 py-3">Product Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock Status</th>
                  <th className="px-4 py-3 hidden md:table-cell">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {products.map((p, idx) => (
                  <tr key={idx} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-4 py-3.5 font-semibold text-neutral-900">{p.name}</td>
                    <td className="px-4 py-3.5 text-neutral-600">{p.category}</td>
                    <td className="px-4 py-3.5 font-bold text-neutral-900">${p.price}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold",
                          p.stock_status.toLowerCase().includes("in stock")
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        )}
                      >
                        {p.stock_status.toLowerCase().includes("in stock") ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        {p.stock_status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-neutral-500 italic hidden md:table-cell">
                      {p.description || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. REFUNDS & ORDERS TAB */}
      {activeTab === "refunds" && (
        <div className="mt-6 bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-neutral-100">
            <h3 className="text-base font-bold text-neutral-900">Refunds & Orders</h3>
            <p className="text-xs text-neutral-500">
              Source: <strong className="font-semibold text-neutral-800">{refundsSource === "supabase" ? "Supabase Database (public.refunds)" : "src/context/ecommerce/Book1.xlsx"}</strong>
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-100">
                <tr>
                  <th className="px-4 py-3">Refund ID</th>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {refunds.map((r, idx) => (
                  <tr key={idx} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-neutral-900">{r.refund_id}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-neutral-600">{r.order_id}</td>
                    <td className="px-4 py-3.5 font-semibold text-neutral-900 capitalize">{r.customer_name}</td>
                    <td className="px-4 py-3.5 font-bold text-red-600">${r.refund_amount}</td>
                    <td className="px-4 py-3.5 text-xs text-neutral-600">{r.reason}</td>
                    <td className="px-4 py-3.5 text-xs text-neutral-500 hidden sm:table-cell">
                      {r.order_date || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. SUPABASE SYNC HUB TAB */}
      {activeTab === "sync" && (
        <div className="mt-6 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-100">
              <div>
                <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
                  <Database className="w-5 h-5 text-black" />
                  Excel-to-Supabase Data Dump
                </h3>
                <p className="text-xs sm:text-sm text-neutral-500 mt-1">
                  Dump Excel spreadsheets from <code>src/context/ecommerce</code> directly into Supabase tables.
                </p>
              </div>

              {isAdmin ? (
                <button
                  onClick={handleDumpToSupabase}
                  disabled={dumpLoading}
                  className="flex items-center gap-2 bg-black hover:bg-neutral-800 disabled:bg-neutral-300 text-white text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-full transition-colors self-start sm:self-auto"
                >
                  {dumpLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Dumping to Supabase...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      Dump Data to Supabase
                    </>
                  )}
                </button>
              ) : (
                <div className="text-xs text-neutral-500 italic">
                  Admin authorization required to trigger dump.
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              <div className="p-4 bg-neutral-50 rounded-xl border border-neutral-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-neutral-800">1. Products Data File</span>
                  <span className="text-[10px] bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded">Ready</span>
                </div>
                <div className="text-xs text-neutral-600 font-mono">src/context/ecommerce/ecomerce.xlsx</div>
                <div className="text-xs text-neutral-500 mt-2">
                  Contains <strong>{products.length}</strong> products ready to insert into <code>public.products</code>.
                </div>
              </div>

              <div className="p-4 bg-neutral-50 rounded-xl border border-neutral-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs text-neutral-800">2. Refunds & Orders File</span>
                  <span className="text-[10px] bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded">Ready</span>
                </div>
                <div className="text-xs text-neutral-600 font-mono">src/context/ecommerce/Book1.xlsx</div>
                <div className="text-xs text-neutral-500 mt-2">
                  Contains <strong>{refunds.length}</strong> orders/refunds ready to insert into <code>public.refunds</code>.
                </div>
              </div>
            </div>
          </div>

          {/* SQL Setup Helper */}
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="text-sm font-bold text-neutral-900">Supabase Table Schema Setup</h4>
                <p className="text-xs text-neutral-500">
                  If you haven&apos;t run the SQL schema in Supabase yet, paste this once into your Supabase SQL Editor:
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopySql}
                  className="flex items-center gap-1.5 text-xs font-medium border border-neutral-300 hover:bg-neutral-50 px-3 py-1.5 rounded-full transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedSql ? "Copied!" : "Copy SQL"}
                </button>
                <a
                  href="https://supabase.com/dashboard/project/exqxzgywbutshkqcxzqd/sql/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-medium bg-black hover:bg-neutral-800 text-white px-3 py-1.5 rounded-full transition-colors"
                >
                  Open Supabase SQL Editor
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <pre className="p-4 bg-neutral-900 text-neutral-200 rounded-xl text-xs font-mono overflow-x-auto max-h-56 leading-relaxed">
              {SQL_SCHEMA}
            </pre>
          </div>
        </div>
      )}

      {/* 4. USERS TAB (ADMIN ONLY) */}
      {activeTab === "users" && isAdmin && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
            <h3 className="text-base font-bold text-neutral-900 mb-4 pb-3 border-b border-neutral-100 flex items-center gap-2">
              <Users className="w-4 h-4" />
              Create New User
            </h3>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Role *</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setNewUserRole("viewer")}
                    className={cn(
                      "p-2.5 rounded-xl border text-left transition-all",
                      newUserRole === "viewer"
                        ? "border-black bg-neutral-900 text-white"
                        : "border-neutral-200 bg-neutral-50 text-neutral-700"
                    )}
                  >
                    <div className="font-bold text-xs flex items-center gap-1">
                      <Eye className="w-3 h-3" /> Viewer
                    </div>
                    <div className="text-[10px] opacity-75">View only</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewUserRole("admin")}
                    className={cn(
                      "p-2.5 rounded-xl border text-left transition-all",
                      newUserRole === "admin"
                        ? "border-black bg-neutral-900 text-white"
                        : "border-neutral-200 bg-neutral-50 text-neutral-700"
                    )}
                  >
                    <div className="font-bold text-xs flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-yellow-400" /> Admin
                    </div>
                    <div className="text-[10px] opacity-75">Full access</div>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={createUserLoading}
                className="w-full bg-black hover:bg-neutral-800 disabled:bg-neutral-300 text-white py-2.5 rounded-full text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                {createUserLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Create User
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-neutral-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">Platform Users ({users.length})</h3>
              <button
                onClick={loadUsers}
                className="text-xs text-neutral-500 hover:text-black flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-100">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-neutral-900">{u.fullName || "—"}</div>
                        <div className="text-neutral-500 font-mono">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {u.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-900 text-white">
                            <ShieldCheck className="w-2.5 h-2.5 text-yellow-400" /> ADMIN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-700">
                            <Eye className="w-2.5 h-2.5 text-neutral-500" /> VIEWER
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-500">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
