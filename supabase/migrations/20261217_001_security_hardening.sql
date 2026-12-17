-- Security hardening. No data is changed, only who can reach it.

-- 1. Tables reachable with the public key, without signing in. n8n connects as
--    the table owner or service_role, so it is not affected.
alter table public.agent_memory     enable row level security;
alter table public.viviera_leads    enable row level security;
alter table public.viviera_messages enable row level security;

revoke all on public.agent_memory, public.viviera_leads, public.viviera_messages
  from anon, authenticated;

-- 2. Functions only n8n calls (service_role). gn_ingest_whatsapp_turn already
--    works this way. Without this, anyone could insert fake leads and messages.
revoke execute on function public.viviera_ingest_whatsapp_turn(text, text, text, boolean, boolean, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.viviera_set_reunion(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.mark_lead_derivado(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.fz_ingest_whatsapp_turn(text, text, text, text, text, text, boolean, text, text, text, text, text, boolean, text, text, text) from public, anon, authenticated;

grant execute on function public.viviera_ingest_whatsapp_turn(text, text, text, boolean, boolean, text, text, text, text, text, text) to service_role;
grant execute on function public.viviera_set_reunion(text, timestamptz) to service_role;
grant execute on function public.mark_lead_derivado(text, text, text, text) to service_role;
grant execute on function public.fz_ingest_whatsapp_turn(text, text, text, text, text, text, boolean, text, text, text, text, text, boolean, text, text, text) to service_role;

-- 3. Projects: any signed-in user could read everything. The subquery respects
--    the pm_clients policies: admin_global sees all, a pm only their projects,
--    everyone else nothing.
drop policy if exists pm_tasks_select on public.pm_tasks;
create policy pm_tasks_select on public.pm_tasks for select to authenticated
  using (client_id in (select id from public.pm_clients));

drop policy if exists pm_sections_select on public.pm_sections;
create policy pm_sections_select on public.pm_sections for select to authenticated
  using (client_id in (select id from public.pm_clients));

drop policy if exists pm_briefs_select on public.pm_briefs;
create policy pm_briefs_select on public.pm_briefs for select to authenticated
  using (client_id in (select id from public.pm_clients));

drop policy if exists pm_reports_select on public.pm_reports;
create policy pm_reports_select on public.pm_reports for select to authenticated
  using (client_id in (select id from public.pm_clients));

drop policy if exists pm_briefs_insert on public.pm_briefs;
create policy pm_briefs_insert on public.pm_briefs for insert to authenticated
  with check (client_id in (select id from public.pm_clients));

-- 4. Old CRM tables: any signed-in user could edit any lead. The dashboard
--    updates public.leads, which already filters by client.
drop policy if exists "authenticated users can update lead stage" on public.gn_leads;
drop policy if exists "authenticated users can update lead stage" on public.fz_leads;
