import { redirect } from 'next/navigation';
import { createClient } from '@/app/utils/supabase/server';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { Role, DashboardContext, defaultRouteForRole, KNOWN_ROLES } from '@/lib/permissions';
import { SectionKey } from '@/lib/sections';
import { getPmUserConfig } from '@/lib/pm/user-config';
import DashboardShell from './DashboardShell';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('role, client_id')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    redirect('/login?error=no_profile');
  }

  const role = profile.role as Role;

  if (!KNOWN_ROLES.includes(role)) {
    redirect('/login?error=unknown_role');
  }

  const { data: perms } = await supabase
    .from('section_permissions')
    .select('section_key')
    .eq('role', role);

  const allowedSections: SectionKey[] = (perms ?? []).map(
    (p: { section_key: string }) => p.section_key as SectionKey
  );

  if (allowedSections.length === 0) {
    redirect('/dashboard/settings');
  }

  const initialPmGids = role === 'pm'
    ? (await getPmUserConfig(user.id))?.projectGids ?? []
    : null;

  // An lc_client has no read access to `clients` (the row holds internal
  // fields), so the server reads only the name to show in the sidebar.
  const companyName = role === 'lc_client' && profile.client_id
    ? (await supabaseAdmin
        .from('clients')
        .select('company_name')
        .eq('id', profile.client_id)
        .maybeSingle()).data?.company_name ?? null
    : null;

  return (
    <DashboardShell
      initialRole={role}
      initialAllowedSections={allowedSections}
      initialUserId={user.id}
      initialPmGids={initialPmGids}
      companyName={companyName}
    >
      {children}
    </DashboardShell>
  );
}
