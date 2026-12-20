create table if not exists app_secrets (
  name text primary key,
  value text not null
);

create table if not exists contractors (
  id text primary key,
  created_at timestamptz not null default now(),
  full_name text not null,
  company_name text,
  email text not null,
  email_norm text not null unique,
  phone text not null,
  phone_norm text not null,
  password_salt text not null,
  password_hash text not null
);

create index if not exists contractors_phone_idx on contractors (phone_norm);

alter table calculations add column if not exists user_id text;
create index if not exists calculations_user_idx on calculations (user_id);

alter table pro_requests add column if not exists user_id text;
