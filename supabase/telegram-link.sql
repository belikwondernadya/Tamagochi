create table public.telegram_pet_links (
  owner uuid primary key references auth.users(id) on delete cascade,
  launch_hash text unique,
  code_hash text unique,
  expires_at timestamptz
);
alter table public.telegram_pet_links enable row level security;
revoke all on public.telegram_pet_links from public, anon, authenticated;
grant select on public.telegram_pet_links to service_role;
grant select,insert,update on public.account_pet_saves to service_role;

create function public.issue_pet_link() returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text := upper(left(replace(gen_random_uuid()::text,'-',''),12));
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  insert into public.telegram_pet_links(owner,code_hash,expires_at)
  values(auth.uid(), encode(sha256(convert_to(code,'UTF8')),'hex'), now()+interval '10 minutes')
  on conflict(owner) do update set code_hash=excluded.code_hash, expires_at=excluded.expires_at
  where telegram_pet_links.launch_hash is null;
  if not found then return null; end if;
  return code;
end;
$$;
revoke all on function public.issue_pet_link() from public, anon;
grant execute on function public.issue_pet_link() to authenticated;

create function public.redeem_pet_link(code text, verified_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if verified_hash !~ '^[0-9a-f]{64}$' or code !~ '^[A-F0-9]{12}$' then return false; end if;
  update public.telegram_pet_links set launch_hash=verified_hash,code_hash=null,expires_at=null
  where code_hash=encode(sha256(convert_to(code,'UTF8')),'hex') and expires_at>now() and launch_hash is null;
  return found;
exception when unique_violation then return false;
end;
$$;
revoke all on function public.redeem_pet_link(text,text) from public, anon, authenticated;
grant execute on function public.redeem_pet_link(text,text) to service_role;
