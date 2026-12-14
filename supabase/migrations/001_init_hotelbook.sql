create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text,
  role text not null default 'guest' check (role in ('admin', 'guest')),
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  location text,
  price_kes numeric(12,2) not null default 0,
  rating numeric(3,2) default 0,
  available boolean not null default true,
  amenities text[] not null default '{}',
  image_url text,
  description text,
  max_guests integer not null default 1,
  reviews integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  check_in date,
  check_out date,
  guests integer default 1,
  total_kes numeric(12,2) not null default 0,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','paid','success','failed')),
  mpesa_receipt text,
  phone_number text,
  created_at timestamptz not null default now()
);

create table if not exists public.mpesa_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  checkout_request_id text,
  merchant_request_id text,
  mpesa_receipt text,
  phone_number text,
  amount_kes numeric(12,2),
  result_code integer,
  result_desc text,
  status text not null default 'pending',
  sms_status text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    case when lower(coalesce(new.email,'')) = 'torrisemanuel@gmail.com' then 'admin' else 'guest' end
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    role = case
      when lower(coalesce(excluded.email,'')) = 'torrisemanuel@gmail.com' then 'admin'
      else public.profiles.role
    end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (role = 'admin' or lower(email) = 'torrisemanuel@gmail.com')
  );
$$;

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.bookings enable row level security;
alter table public.mpesa_logs enable row level security;

create policy "profiles_select_own_or_admin" on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_admin());
create policy "profiles_update_own_or_admin" on public.profiles for update to authenticated
using (id = (select auth.uid()) or public.is_admin())
with check (id = (select auth.uid()) or public.is_admin());

create policy "rooms_public_select" on public.rooms for select to anon, authenticated using (true);
create policy "rooms_admin_insert" on public.rooms for insert to authenticated with check (public.is_admin());
create policy "rooms_admin_update" on public.rooms for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "rooms_admin_delete" on public.rooms for delete to authenticated using (public.is_admin());

create policy "bookings_own_select" on public.bookings for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());
create policy "bookings_own_insert" on public.bookings for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "bookings_own_or_admin_update" on public.bookings for update to authenticated
using (user_id = (select auth.uid()) or public.is_admin())
with check (user_id = (select auth.uid()) or public.is_admin());

create policy "mpesa_logs_own_select" on public.mpesa_logs for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());

insert into public.rooms (name, category, location, price_kes, rating, available, amenities, image_url, description)
select * from (values
  ('Cozy Single Room','Single','Nairobi CBD',2500::numeric,'4.2'::numeric,true,array['WiFi','TV','Work Desk','Mini Fridge'],'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800&q=80','Perfect for solo travelers.'),
  ('Standard Double Room','Double','Westlands',4500::numeric,'4.5'::numeric,true,array['WiFi','TV','AC','Mini Bar','Safe'],'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=800&q=80','Spacious double room for couples or friends.')
) seed(name,category,location,price_kes,rating,available,amenities,image_url,description)
where not exists (select 1 from public.rooms);
