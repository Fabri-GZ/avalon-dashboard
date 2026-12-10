export type N8nDispatchResult = { ok: true } | { ok: false; error: string }

// POSTs a job to an n8n webhook waiting only for the 2xx ack (10s timeout).
// Server-only: reads the shared secret. Callers own marking their job row as
// `error` on failure, since each flow writes to a different table.
export async function postToN8n(url: string, payload: unknown): Promise<N8nDispatchResult> {
  // Shared secret (server-only): n8n rejects calls without it. Fails closed so a
  // missing env var never sends an unauthenticated request.
  const secret = process.env.N8N_REPORTES_WEBHOOK_SECRET
  if (!secret) {
    console.error('[reportes/dispatch] N8N_REPORTES_WEBHOOK_SECRET is not set')
    return { ok: false, error: 'Reportes no configurado (falta N8N_REPORTES_WEBHOOK_SECRET)' }
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-avalon-webhook-secret': secret,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) {
      console.error('[reportes/dispatch] n8n ack no-ok:', res.status)
      return { ok: false, error: `n8n ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    console.error('[reportes/dispatch] n8n dispatch error:', err)
    return { ok: false, error: 'No se pudo despachar a n8n' }
  }
}

export type N8nJsonResult =
  | { ok: true; status: number; body: unknown }
  | { ok: false; reason: 'not_configured' | 'network'; error: string }

// Sibling of `postToN8n` for webhooks that answer with data (e.g. the Google
// conversions listing): same secret header and fail-closed rule, but it hands
// back the HTTP status and the parsed JSON body (null when it is not JSON) so
// the caller can tell a bad request from an upstream error.
export async function postToN8nForJson(url: string, payload: unknown, timeoutMs = 20_000): Promise<N8nJsonResult> {
  const secret = process.env.N8N_REPORTES_WEBHOOK_SECRET
  if (!secret) {
    console.error('[reportes/dispatch] N8N_REPORTES_WEBHOOK_SECRET is not set')
    return { ok: false, reason: 'not_configured', error: 'Falta N8N_REPORTES_WEBHOOK_SECRET' }
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-avalon-webhook-secret': secret,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })
    const body: unknown = await res.json().catch(() => null)
    return { ok: true, status: res.status, body }
  } catch (err) {
    console.error('[reportes/dispatch] n8n request error:', err)
    return { ok: false, reason: 'network', error: 'No se pudo conectar con n8n' }
  }
}
