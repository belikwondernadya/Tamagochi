create table public.telegram_accounts (
 telegram_id text primary key check (telegram_id ~ '^[1-9][0-9]{0,15}$'),
 owner uuid unique not null references auth.users(id) on delete cascade
);
alter table public.telegram_accounts enable row level security;
revoke all on public.telegram_accounts from public,anon,authenticated;
grant select,insert on public.telegram_accounts to service_role;

create or replace function public.telegram_user_lookup(p_telegram_id text, p_subject text default null)
returns uuid language sql stable security definer set search_path = '' as $$
 select id from (
   select owner as id, -1 as priority from public.telegram_accounts where telegram_id=p_telegram_id
   union all
   select u.id, 0 as priority from auth.users u where u.raw_app_meta_data->>'telegram_id'=p_telegram_id
   union all
   select i.user_id, 1 from auth.identities i join auth.users u on u.id=i.user_id
   where i.provider='custom:telegram' and i.provider_id=p_subject and i.identity_data->>'iss'='https://oauth.telegram.org'
     and (i.identity_data->>'aud'='8838736979' or i.identity_data->'aud'='["8838736979"]'::jsonb) and u.raw_app_meta_data->>'telegram_id' is null
 ) candidates order by priority limit 1
$$;
revoke all on function public.telegram_user_lookup(text,text) from public,anon,authenticated;
grant execute on function public.telegram_user_lookup(text,text) to service_role;

-- Copy a previously verified save only into an empty account.
create or replace function public.telegram_restore_save(p_owner uuid,p_id text,p_subject text)
returns void language sql security definer set search_path = '' as $$
 insert into public.account_pet_saves(owner,pet,revision)
 select p_owner, pet, 1 from (
   select a.pet, 1 as priority from public.account_pet_saves a join auth.identities i on i.user_id=a.owner
   where i.provider='custom:telegram' and i.provider_id=p_subject and i.identity_data->>'iss'='https://oauth.telegram.org' and (i.identity_data->>'aud'='8838736979' or i.identity_data->'aud'='["8838736979"]'::jsonb)
   union all
   select a.pet, 2 from public.account_pet_saves a join public.telegram_pet_links l on l.owner=a.owner
   where l.launch_hash=encode(sha256(convert_to('telegram:8838736979:'||p_id,'UTF8')),'hex')
   union all
   select p.pet, 3 from public.pet_saves p where p.owner_hash=encode(sha256(convert_to('telegram:8838736979:'||p_id,'UTF8')),'hex')
 ) s where exists(select from auth.users u where u.id=p_owner and u.raw_app_meta_data->>'telegram_id'=p_id)
 order by priority limit 1 on conflict(owner) do nothing
$$;
revoke all on function public.telegram_restore_save(uuid,text,text) from public,anon,authenticated;
grant execute on function public.telegram_restore_save(uuid,text,text) to service_role;

create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;
create view admin.players as select u.raw_app_meta_data->>'telegram_id' as telegram_id,
 u.raw_user_meta_data->>'username' as username, u.raw_user_meta_data->>'name' as name,
 u.created_at, u.last_sign_in_at, a.pet from auth.users u left join public.account_pet_saves a on a.owner=u.id
 where u.raw_app_meta_data->>'telegram_id' is not null;
revoke all on admin.players from public, anon, authenticated;
