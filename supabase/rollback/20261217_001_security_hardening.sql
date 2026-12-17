-- Restores the state before 20261217_001_security_hardening.sql.
-- Emergency use only: it reopens every hole that migration closes.
alter table public.agent_memory     disable row level security;
alter table public.viviera_leads    disable row level security;
alter table public.viviera_messages disable row level security;
grant all on public.agent_memory, public.viviera_leads, public.viviera_messages to anon, authenticated;

grant execute on function public.viviera_ingest_whatsapp_turn(text, text, text, boolean, boolean, text, text, text, text, text, text) to public, anon, authenticated;
grant execute on function public.viviera_set_reunion(text, timestamptz) to public, anon, authenticated;
grant execute on function public.mark_lead_derivado(text, text, text, text) to public, anon, authenticated;
grant execute on function public.fz_ingest_whatsapp_turn(text, text, text, text, text, text, boolean, text, text, text, text, text, boolean, text, text, text) to public, anon, authenticated;

alter policy pm_tasks_select    on public.pm_tasks    using (true);
alter policy pm_sections_select on public.pm_sections using (true);
alter policy pm_briefs_select   on public.pm_briefs   using (true);
alter policy pm_reports_select  on public.pm_reports  using (true);
alter policy pm_briefs_insert   on public.pm_briefs   with check (true);

create policy "authenticated users can update lead stage" on public.gn_leads
  for update to authenticated using (true) with check (stage <> 'derivado'::text);
create policy "authenticated users can update lead stage" on public.fz_leads
  for update to authenticated using (true) with check (stage <> 'derivado'::text);
