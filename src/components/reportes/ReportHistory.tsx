'use client'

import { LuPlus } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import { PlatformLogo } from '@/components/ui/platform-logo'
import type { AccountRow, Report, ReportClientGroup, ReportType } from '@/lib/reportes/types'
import { periodLabel, generatedAt } from '@/lib/reportes/format'
import { displayStatus } from '@/lib/reportes/display-status'
import { ReportCard } from './ReportCard'
import { ReportRowActions } from './ReportRowActions'
import { StatusBadge } from './StatusBadge'

const TYPE_LABEL: Record<ReportType, string> = {
  summary: 'Básico',
  complete: 'Completo',
}

// Fixed columns so the flag and status pills of every row, in every client
// folder, share one vertical axis on the right: [logo] [name] [flag] [status]
// [actions]. The actions block already has a constant width (its slots are
// reserved in `ReportRowActions`), so only the two pill columns need a size.
const ROW_GRID = 'grid grid-cols-[18px_minmax(0,1fr)_112px_140px_auto] items-center gap-x-4'

interface Props {
  /** Accounts of the selected platform, already filtered and grouped by client. */
  groups: ReportClientGroup[]
  /** Hay un reporte generándose: ningún trigger de la sección acepta clicks. */
  busy?: boolean
  onNew: () => void
  onGenerateFor: (accountId: string) => void
  onRetry: (report: Report) => void
  onSend: (accountId: string) => void
}

type RowHandlers = Pick<Props, 'busy' | 'onGenerateFor' | 'onRetry' | 'onSend'>

function AccountLine({
  row,
  busy = false,
  onGenerateFor,
  onRetry,
  onSend,
}: { row: AccountRow } & RowHandlers) {
  const { account, latest, lastDone, latestComplete, latestDoneRender } = row

  return (
    <li className={`${ROW_GRID} px-4 py-3 transition-colors duration-150 ease-in hover:bg-accent/50`}>
      <PlatformLogo platform={account.platform} className="size-[18px]" />

      <div className="min-w-0">
        {/* Clip visually at two lines and carry the exact same string in
            `title`; no aria-label, assistive tech already reads the text. */}
        <p className="line-clamp-2 break-words text-sm font-semibold text-foreground" title={account.name}>
          {account.name}
        </p>
        {latest && (
          <p className="mt-0.5 text-xs text-muted-foreground" title={`Generado: ${generatedAt(latest.created_at)}`}>
            Último: {periodLabel(latest.period_year, latest.period_month)} · {TYPE_LABEL[latest.report_type]}
          </p>
        )}
      </div>

      <div className="justify-self-end">
        {!latest && (
          <span className="inline-flex items-center rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Sin reportes
          </span>
        )}
      </div>

      <div className="justify-self-end">{latest && <StatusBadge status={displayStatus(latest)} />}</div>

      <ReportRowActions
        latest={latest}
        lastDone={lastDone}
        latestComplete={latestComplete}
        latestDoneRender={latestDoneRender}
        accountId={account.id}
        platform={account.platform}
        busy={busy}
        onGenerateFor={onGenerateFor}
        onRetry={onRetry}
        onSend={onSend}
      />
    </li>
  )
}

export function ReportHistory({ groups, busy = false, onNew, onGenerateFor, onRetry, onSend }: Props) {
  return (
    // `text-foreground` is required: this list no longer sits inside a Card
    // (which sets the text color) and `body` declares none, so in dark mode the
    // title and the outline buttons fell back to the browser's black.
    <section className="flex flex-col gap-4 text-foreground">
      {/* gap-y-3: cuando el header envuelve en mobile, el botón cae debajo del
          título y con gap-y-1 quedaban pegados. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <h2 className="text-[15px] font-semibold tracking-tight">Historial por cuenta</h2>
        {/* El `id` no es para estilar: es el ancla de restauración de foco de
            `useFocusTrap`. Cuando el modal de resultado se cierra y el elemento
            que lo abrió ya no está en el DOM — pasa siempre que el resultado lo
            dispara el polling y no un click, o cuando la fila se re-renderiza
            con otro estado — el foco vuelve acá en vez de caer al <body>. Si se
            renombra, hay que renombrar `FALLBACK_TRIGGER_ID` en el hook. */}
        <Button
          id="reportes-generate-trigger"
          size="sm"
          className="ml-auto font-bold transition-all hover:shadow-md hover:shadow-primary/30 active:scale-[0.98]"
          onClick={onNew}
          disabled={busy}
        >
          <LuPlus /> Generar reporte
        </Button>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-xl border border-border bg-card py-12 text-center text-sm text-muted-foreground">
          No hay cuentas que coincidan.
        </p>
      ) : (
        <div className="flex flex-col gap-[22px]">
          {groups.map((group) => {
            const headingId = `reportes-cliente-${group.key || 'sin-cliente'}`
            return (
              <section key={group.key || 'sin-cliente'} aria-labelledby={headingId}>
                {/* Folder ear: sits 1px over the panel border so the tab and the
                    panel read as one shape. */}
                <div className="relative z-[1] -mb-px inline-flex max-w-full items-baseline gap-2 rounded-t-[11px] border border-b-0 border-border bg-secondary px-3.5 py-1.5">
                  <h3 id={headingId} className="truncate text-[13px] font-semibold text-foreground">
                    {group.name}
                  </h3>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {group.rows.length} {group.rows.length === 1 ? 'cuenta' : 'cuentas'}
                  </span>
                </div>

                <div className="overflow-hidden rounded-[0_12px_12px_12px] border border-border bg-card">
                  {/* Desktop: one grid row per account. Below `sm` the same
                      accounts render as cards (`ReportCard`), as before. */}
                  <ul className="hidden divide-y divide-border/60 sm:block">
                    {group.rows.map((row) => (
                      <AccountLine
                        key={row.account.id}
                        row={row}
                        busy={busy}
                        onGenerateFor={onGenerateFor}
                        onRetry={onRetry}
                        onSend={onSend}
                      />
                    ))}
                  </ul>

                  <ul className="flex flex-col gap-2.5 p-3 sm:hidden">
                    {group.rows.map(({ account, latest, lastDone, latestComplete, latestDoneRender }) => (
                      <ReportCard
                        key={account.id}
                        account={account}
                        latest={latest}
                        lastDone={lastDone}
                        latestComplete={latestComplete}
                        latestDoneRender={latestDoneRender}
                        busy={busy}
                        onGenerateFor={onGenerateFor}
                        onRetry={onRetry}
                        onSend={onSend}
                      />
                    ))}
                  </ul>
                </div>
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}
