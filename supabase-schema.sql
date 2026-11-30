-- Supabase SQL Schema for Ecommerce Products and Refunds
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/exqxzgywbutshkqcxzqd/sql/new

-- 1. Create Products Table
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

-- Enable RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Allow public read access
DROP POLICY IF EXISTS "Allow public read on products" ON public.products;
CREATE POLICY "Allow public read on products" ON public.products
  FOR SELECT USING (true);

-- Allow service_role and authenticated users to manage products
DROP POLICY IF EXISTS "Allow manage on products" ON public.products;
CREATE POLICY "Allow manage on products" ON public.products
  FOR ALL USING (true);

-- 2. Create Refunds / Orders Table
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

-- Enable RLS
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;

-- Allow read access
DROP POLICY IF EXISTS "Allow public read on refunds" ON public.refunds;
CREATE POLICY "Allow public read on refunds" ON public.refunds
  FOR SELECT USING (true);

-- Allow manage access
DROP POLICY IF EXISTS "Allow manage on refunds" ON public.refunds;
CREATE POLICY "Allow manage on refunds" ON public.refunds
  FOR ALL USING (true);
