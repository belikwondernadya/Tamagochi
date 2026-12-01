create table public.pet_saves (
  owner_hash text primary key check (length(owner_hash) = 64),
  pet jsonb not null check (jsonb_typeof(pet) = 'object' and octet_length(pet::text) <= 32768),
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.pet_saves enable row level security;
revoke all on public.pet_saves from public, anon, authenticated;
grant select, insert, update on public.pet_saves to service_role;
