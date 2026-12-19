create table if not exists calculations (
  id text primary key,
  request_id text not null unique,
  created_at timestamptz not null default now(),
  email_norm text not null,
  phone_norm text not null,
  full_name text not null,
  company_name text,
  email text not null,
  phone text not null,
  job_address text not null,
  fulfillment text not null,
  calculator text not null,
  use_number integer not null,
  inputs jsonb not null,
  results jsonb not null,
  google_status text not null default 'pending',
  google_detail text,
  form_payload jsonb
);

create index if not exists calculations_email_idx on calculations (email_norm);
create index if not exists calculations_phone_idx on calculations (phone_norm);
create index if not exists calculations_created_idx on calculations (created_at);

create table if not exists pro_requests (
  id text primary key,
  created_at timestamptz not null default now(),
  full_name text not null,
  company_name text,
  email text not null,
  phone text not null,
  email_norm text not null,
  phone_norm text not null,
  note text
);

create index if not exists pro_requests_email_idx on pro_requests (email_norm);

create table if not exists rate_events (
  id text primary key,
  created_at timestamptz not null default now(),
  bucket text not null
);

create index if not exists rate_events_bucket_idx on rate_events (bucket, created_at);
