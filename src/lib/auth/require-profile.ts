import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/app/utils/supabase/server'
import type { Role } from '@/lib/permissions'

export type ProfileAccess =
  | { ok: true; supabase: SupabaseClient; userId: string; role: Role; clientId: string | null }
  | { ok: false; status: 401 | 403 | 500; error: string }

// Session plus profile for API routes that call n8n or write with the service
// role, where RLS does not protect anything. The middleware only checks that
// there is a session on /api, not the role. Each route decides which roles and
// which client it accepts.
export async function requireProfile(): Promise<ProfileAccess> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, status: 401, error: 'No autenticado' }

  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('role, client_id')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    console.error('[auth/require-profile] profile query error:', error)
    return { ok: false, status: 500, error: 'Error verificando permisos' }
  }
  if (!profile) return { ok: false, status: 403, error: 'Sin permisos' }

  return {
    ok: true,
    supabase,
    userId: user.id,
    role: profile.role as Role,
    clientId: profile.client_id,
  }
}
