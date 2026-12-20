alter table contractors add column if not exists pro_plan text not null default 'free';
alter table contractors add column if not exists pro_status text not null default 'free';
alter table contractors add column if not exists pro_paid_through date;
