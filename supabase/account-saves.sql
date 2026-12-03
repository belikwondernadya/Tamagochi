create table public.account_pet_saves (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  pet jsonb not null check (jsonb_typeof(pet) = 'object' and octet_length(pet::text) <= 32768)
);
alter table public.account_pet_saves enable row level security;
revoke all on public.account_pet_saves from public, anon, authenticated;
grant select on public.account_pet_saves to authenticated;
create policy read_own_save on public.account_pet_saves for select to authenticated
using (owner = (select auth.uid()));

create function public.save_account_pet(expected bigint, snapshot jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  saved bigint;
begin
  if player is null then raise insufficient_privilege; end if;
  if expected is null or expected < 0 or snapshot is null
     or jsonb_typeof(snapshot->'name') is distinct from 'string'
     or length(trim(snapshot->>'name')) = 0 then raise invalid_parameter_value; end if;
  if expected = 0 then
    insert into public.account_pet_saves(owner, revision, pet) values(player, 1, snapshot)
    on conflict(owner) do nothing returning revision into saved;
  else
    update public.account_pet_saves set revision = revision + 1, pet = snapshot
      where owner = player and revision = expected returning revision into saved;
  end if;
  return saved;
end;
$$;
revoke all on function public.save_account_pet(bigint,jsonb) from public, anon;
grant execute on function public.save_account_pet(bigint,jsonb) to authenticated;
