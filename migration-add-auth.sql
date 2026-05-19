-- ===========================================
-- Migration: Add Authentication Support
-- This script adds user_id columns to existing tables
-- ===========================================

-- ===========================================
-- PROFILES TABLE (extends auth.users)
-- ===========================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  business_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- ADD user_id TO PRODUCTS TABLE
-- ===========================================

-- Check if user_id column exists, if not add it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'products' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE products ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
    
    -- Update existing rows with a default user (you'll need to handle this manually)
    -- For now, set to NULL temporarily
    ALTER TABLE products ALTER COLUMN user_id DROP NOT NULL;
    
    RAISE NOTICE 'Added user_id column to products table';
  ELSE
    RAISE NOTICE 'user_id column already exists in products table';
  END IF;
END $$;

-- Make user_id NOT NULL after migration (run this after assigning users to existing data)
-- ALTER TABLE products ALTER COLUMN user_id SET NOT NULL;

-- Drop old unique constraint if it exists
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_sku_key;

-- Add new unique constraint with user_id
ALTER TABLE products ADD CONSTRAINT products_user_id_sku_key UNIQUE (user_id, sku);

-- ===========================================
-- ADD user_id TO TRANSACTIONS TABLE
-- ===========================================

-- Check if user_id column exists, if not add it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'transactions' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE transactions ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
    
    -- Update existing rows with a default user (you'll need to handle this manually)
    -- For now, set to NULL temporarily
    ALTER TABLE transactions ALTER COLUMN user_id DROP NOT NULL;
    
    RAISE NOTICE 'Added user_id column to transactions table';
  ELSE
    RAISE NOTICE 'user_id column already exists in transactions table';
  END IF;
END $$;

-- Make user_id NOT NULL after migration (run this after assigning users to existing data)
-- ALTER TABLE transactions ALTER COLUMN user_id SET NOT NULL;

-- ===========================================
-- INDEXES
-- ===========================================
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_updated_at ON products(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_completed_at ON transactions(completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);

-- ===========================================
-- ROW LEVEL SECURITY (RLS)
-- ===========================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- ===========================================
-- PROFILES POLICIES
-- ===========================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

-- Users can view their own profile
CREATE POLICY "Users can view own profile" 
ON profiles FOR SELECT 
USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile" 
ON profiles FOR UPDATE 
USING (auth.uid() = id);

-- Users can insert their own profile (triggered on signup)
CREATE POLICY "Users can insert own profile" 
ON profiles FOR INSERT 
WITH CHECK (auth.uid() = id);

-- ===========================================
-- PRODUCTS POLICIES
-- ===========================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own products" ON products;
DROP POLICY IF EXISTS "Users can insert own products" ON products;
DROP POLICY IF EXISTS "Users can update own products" ON products;
DROP POLICY IF EXISTS "Users can delete own products" ON products;

-- Allow public access for rows without user_id (migration period)
CREATE POLICY "Allow public access during migration" 
ON products FOR ALL 
USING (user_id IS NULL);

-- Users can view their own products
CREATE POLICY "Users can view own products" 
ON products FOR SELECT 
USING (auth.uid() = user_id);

-- Users can insert their own products
CREATE POLICY "Users can insert own products" 
ON products FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Users can update their own products
CREATE POLICY "Users can update own products" 
ON products FOR UPDATE 
USING (auth.uid() = user_id);

-- Users can delete their own products
CREATE POLICY "Users can delete own products" 
ON products FOR DELETE 
USING (auth.uid() = user_id);

-- ===========================================
-- TRANSACTIONS POLICIES
-- ===========================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own transactions" ON transactions;
DROP POLICY IF EXISTS "Users can insert own transactions" ON transactions;

-- Allow public access for rows without user_id (migration period)
CREATE POLICY "Allow public access during migration" 
ON transactions FOR ALL 
USING (user_id IS NULL);

-- Users can view their own transactions
CREATE POLICY "Users can view own transactions" 
ON transactions FOR SELECT 
USING (auth.uid() = user_id);

-- Users can insert their own transactions
CREATE POLICY "Users can insert own transactions" 
ON transactions FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- ===========================================
-- FUNCTIONS & TRIGGERS
-- ===========================================

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, business_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'business_name'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
