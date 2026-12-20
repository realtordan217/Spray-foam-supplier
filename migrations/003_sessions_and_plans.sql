alter table contractors add column if not exists session_version integer not null default 1;
alter table pro_requests add column if not exists plan text;
