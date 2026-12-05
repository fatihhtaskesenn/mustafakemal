-- Barbers (Düz Berberler) & Kasa (Cash Register) tables

create table if not exists public.barbers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  title text not null default 'Berber',
  pin text not null,
  commission_rate integer not null default 50 check (commission_rate >= 0 and commission_rate <= 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kasa_entries (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('income', 'expense')),
  amount numeric(10, 2) not null check (amount > 0),
  payment_method text not null default 'cash' check (payment_method in ('cash', 'card', 'transfer')),
  description text not null,
  entry_date date not null default current_date,
  barber_id uuid references public.barbers(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  created_by text not null default 'Yönetici Berber',
  created_at timestamptz not null default now()
);

alter table public.appointments
  add column if not exists barber_id uuid references public.barbers(id) on delete set null,
  add column if not exists payment_method text check (payment_method in ('cash', 'card', 'transfer', 'debt')),
  add column if not exists final_price numeric(10, 2);

-- Allow multiple barbers to serve customers at the same time (conflict check per barber)
alter table public.appointments
  drop constraint if exists excl_appointment_no_overlap;

alter table public.appointments
  add constraint excl_appointment_no_overlap
  exclude using gist (
    barber_id with =,
    appointment_date with =,
    tsrange(('2000-01-01'::date + start_time), ('2000-01-01'::date + end_time), '[)') with &&
  )
  where (status in ('pending', 'confirmed') and barber_id is not null);
