create table if not exists contractor_profiles (
  user_id text primary key,
  company_name text,
  phone text,
  email text,
  website text,
  logo_id text,
  closed_cell_rate numeric not null default 2.00,
  open_cell_rate numeric not null default 0.53,
  roofing_rate numeric not null default 2.00,
  sales_tax_pct numeric not null default 10.25,
  labor_rate numeric not null default 0,
  removal_rate numeric not null default 0,
  benchmarks jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists contractor_files (
  id text primary key,
  user_id text not null,
  kind text not null,
  filename text not null,
  mime text not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);

create index if not exists contractor_files_user_idx on contractor_files (user_id, kind);
