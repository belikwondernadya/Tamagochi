create table public.tamagochi_bot (
  singleton boolean primary key default true check (singleton),
  bot_id text not null check (bot_id ~ '^[1-9][0-9]{0,15}$')
);
alter table public.tamagochi_bot enable row level security;
revoke all on public.tamagochi_bot from public, anon, authenticated;
grant select on public.tamagochi_bot to service_role;
