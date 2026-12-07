-- Barbers & Kasa (Cash Register) tables + per-barber appointment overlap constraint

create table if not exists public.barbers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  title text not null default 'Berber',
  pin text not null default '1234',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kasa_entries (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('income', 'expense')),
  amount numeric(10, 2) not null check (amount > 0),
  payment_method text not null default 'cash' check (payment_method in ('cash', 'card', 'transfer', 'debt')),
  description text not null,
  entry_date date not null default current_date,
  barber_id uuid references public.barbers(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  created_by text not null default 'Mustafa Kemal',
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

alter table public.barbers enable row level security;
alter table public.kasa_entries enable row level security;

drop policy if exists "Public can view active barbers" on public.barbers;
create policy "Public can view active barbers"
  on public.barbers for select
  using (is_active = true);

drop policy if exists "Admins can manage barbers" on public.barbers;
create policy "Admins can manage barbers"
  on public.barbers for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage kasa_entries" on public.kasa_entries;
create policy "Admins can manage kasa_entries"
  on public.kasa_entries for all
  using (public.is_admin())
  with check (public.is_admin());
