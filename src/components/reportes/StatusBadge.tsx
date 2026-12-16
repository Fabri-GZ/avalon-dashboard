import { StatusChip } from '@/components/ui/status-chip'
import type { ReportDisplayStatus } from '@/lib/reportes/types'

/** One `--status-*` token per state, see `StatusChip`. */
const STATUS: Record<ReportDisplayStatus | 'none', { label: string; token: string; spin?: boolean }> = {
  pending: { label: 'En cola', token: 'var(--status-pending)' },
  running: { label: 'Generando…', token: 'var(--status-running)', spin: true },
  draft_ready: { label: 'Borrador listo', token: 'var(--status-draft)' },
  done: { label: 'Listo', token: 'var(--status-done)' },
  // Sent is a further success step of `done`, so it shares the success token.
  sent: { label: 'Enviado', token: 'var(--status-done)' },
  error: { label: 'Error', token: 'var(--status-error)' },
  // Absence of a report is not a status the pipeline can emit, so it has no
  // --status-* token: it stays on the neutral muted colour on purpose.
  none: { label: 'Sin reporte', token: 'var(--muted-foreground)' },
}

export function StatusBadge({ status }: { status: ReportDisplayStatus | 'none' }) {
  // A status this build does not know must not take the whole page down.
  const { label, token, spin } = STATUS[status] ?? STATUS.none

  return <StatusChip label={label} token={token} spin={spin} />
}
