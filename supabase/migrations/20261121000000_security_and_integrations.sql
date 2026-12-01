-- ============================================================================
-- PennyPath Supabase Migration: Advanced Security, Connected Accounts & Categorization
-- ============================================================================
-- Version: 20261121000000
-- Rules:
-- 1. All monetary amounts stored as integer PAISE (bigint), never floats.
-- 2. Every table has: id uuid pk default gen_random_uuid(), user_id uuid, created_at timestamptz.
-- 3. Row Level Security (RLS) enabled and FORCED on every table with strict owner-only policies.
-- 4. No sensitive banking credentials (passwords, UPI PINs, OTPs) are ever stored.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CONNECTED ACCOUNTS (Account Aggregator & Consent Management)
-- ----------------------------------------------------------------------------
create table if not exists public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  institution_name text not null,
  institution_logo text,
  account_type text not null check (account_type in ('savings', 'current', 'demat', 'credit_card')),
  account_masked text not null,
  connection_status text not null check (connection_status in ('connected', 'pending', 'failed', 'disconnected', 'sync_required')),
  provider text not null default 'RBI Account Aggregator (Setu / Sahamati)',
  permissions text[] not null default array['Read-only transaction statements', 'Read-only account balance'],
  consent_handle text,
  last_synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Index for fast user queries
create index if not exists idx_connected_accounts_user_id on public.connected_accounts(user_id);

-- Enforce and force RLS
alter table public.connected_accounts enable row level security;
alter table public.connected_accounts force row level security;

-- Owner-only RLS policies
create policy "connected_accounts_select_own"
  on public.connected_accounts for select
  using (auth.uid() = user_id);

create policy "connected_accounts_insert_own"
  on public.connected_accounts for insert
  with check (auth.uid() = user_id);

create policy "connected_accounts_update_own"
  on public.connected_accounts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "connected_accounts_delete_own"
  on public.connected_accounts for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 2. CATEGORIZATION RULES (Smart Learned Merchant -> Category Mappings)
-- ----------------------------------------------------------------------------
create table if not exists public.categorization_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  keyword text not null,
  category_key text not null,
  confidence numeric not null default 0.95 check (confidence between 0 and 1.0),
  user_confirmed_count int not null default 1 check (user_confirmed_count >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_user_keyword unique (user_id, keyword)
);

create index if not exists idx_categorization_rules_user_id on public.categorization_rules(user_id);

alter table public.categorization_rules enable row level security;
alter table public.categorization_rules force row level security;

create policy "categorization_rules_select_own"
  on public.categorization_rules for select
  using (auth.uid() = user_id);

create policy "categorization_rules_insert_own"
  on public.categorization_rules for insert
  with check (auth.uid() = user_id);

create policy "categorization_rules_update_own"
  on public.categorization_rules for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "categorization_rules_delete_own"
  on public.categorization_rules for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. EXPAND TRANSACTIONS SOURCE CHECK
-- ----------------------------------------------------------------------------
-- Allow 'imported' and 'synced' in transactions source column
alter table public.transactions drop constraint if exists transactions_source_check;
alter table public.transactions add constraint transactions_source_check
  check (source in ('manual', 'sms', 'imported', 'synced'));
