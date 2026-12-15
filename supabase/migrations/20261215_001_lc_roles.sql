-- Avalon One, Línea de Crédito (phase 1): roles.
--
-- Two new roles in user_profiles:
--   * lc_client: a Línea de Crédito client. Sees only its own LC data and can
--     submit orders. Its user_profiles.client_id is the anchor for every LC
--     RLS policy.
--   * lc_staff: Línea de Crédito staff (Roxy, Eros). Reads and writes every LC
--     table, including internal data the client never sees (agencies, fees).
--
-- section_permissions rows for these roles are added with the UI (task T3),
-- once the section keys exist.

alter table public.user_profiles
  drop constraint if exists user_profiles_role_check;

alter table public.user_profiles
  add constraint user_profiles_role_check
  check (role = any (array[
    'admin_global', 'client_user', 'comercial', 'pm', 'cm', 'paid_media',
    'lc_client', 'lc_staff'
  ]));

-- Staff check for LC policies: admin_global or lc_staff.
create or replace function public.is_lc_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_profiles p
    where p.id = auth.uid()
      and p.role in ('admin_global', 'lc_staff')
  );
$$;

-- The LC client id of the current user, or null when the user is not an
-- lc_client. Policies compare row client_id against this value.
create or replace function public.lc_user_client_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.client_id
  from public.user_profiles p
  where p.id = auth.uid()
    and p.role = 'lc_client'
  limit 1;
$$;

-- get_user_client_id() feeds the existing CRM and chatbot policies (leads,
-- messages, ...) without checking the role. An lc_client has a client_id too,
-- so without this guard it would also read that client's CRM data. LC
-- policies use lc_user_client_id() instead.
create or replace function public.get_user_client_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.client_id
  from public.user_profiles p
  where p.id = auth.uid()
    and p.role is distinct from 'lc_client'
  limit 1;
$$;

revoke all on function public.is_lc_staff() from public, anon;
revoke all on function public.lc_user_client_id() from public, anon;
grant execute on function public.is_lc_staff() to authenticated;
grant execute on function public.lc_user_client_id() to authenticated;
