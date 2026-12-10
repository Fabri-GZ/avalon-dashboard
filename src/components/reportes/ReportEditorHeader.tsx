import Link from 'next/link'
import { LuArrowLeft } from 'react-icons/lu'
import { GoogleLogo, MetaLogo } from '@/components/ui/platform-logo'
import { periodLabel } from '@/lib/reportes/format'

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'

// Dot + label of the save state; "idle" and "saved" both mean nothing is pending.
const SAVE_STATUS: Record<SaveState, { label: string; dot: string }> = {
  idle: { label: 'Guardado', dot: 'bg-emerald-500' },
  saved: { label: 'Guardado', dot: 'bg-emerald-500' },
  dirty: { label: 'Cambios sin guardar…', dot: 'bg-amber-500' },
  saving: { label: 'Guardando…', dot: 'bg-primary animate-pulse' },
  error: { label: 'No se pudo guardar', dot: 'bg-destructive' },
}

const MAX_VERSIONS = 3

export interface EditorSummary {
  sections: number
  edited: number
  /** Manual sections (Google auction) still empty. */
  manualPending: number
}

interface Props {
  accountName: string
  year: number
  month: number
  version: number
  /** Every complete version of the period, the current one included. */
  versions: { id: string; version: number }[]
  currentId: string
  editable: boolean
  saveState: SaveState
  platform: string | null
  summary: EditorSummary
}

export function ReportEditorHeader({
  accountName,
  year,
  month,
  version,
  versions,
  currentId,
  editable,
  saveState,
  platform,
  summary,
}: Props) {
  const isGoogle = platform === 'google'
  const status = SAVE_STATUS[saveState]
  const allVersions = versions.some((v) => v.id === currentId)
    ? [...versions].sort((a, b) => a.version - b.version)
    : [...versions, { id: currentId, version }].sort((a, b) => a.version - b.version)
  // At most the 3 latest versions, so v10 does not take the whole width; an older
  // version being viewed takes the place of the oldest of them.
  const latest = allVersions.slice(-MAX_VERSIONS)
  const shown = latest.some((v) => v.id === currentId)
    ? latest
    : [{ id: currentId, version }, ...latest.slice(1)]

  return (
    <header className="space-y-5">
      <Link
        href="/dashboard/reportes"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground"
      >
        <LuArrowLeft className="size-3.5" /> Reportes
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2.5">
          <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            {isGoogle ? <GoogleLogo /> : <MetaLogo />}
            <span className="text-foreground">{isGoogle ? 'Google Ads' : 'Meta Ads'}</span> · Reporte completo
          </p>
          <h1 className="font-unbounded text-3xl leading-tight font-bold text-foreground">{accountName}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[15px] text-foreground/80">{periodLabel(year, month)}</span>
            {shown.length > 1 ? (
              <nav
                aria-label="Versiones del período"
                className="flex rounded-full border border-border bg-card p-[3px]"
              >
                {shown.map((v) =>
                  v.id === currentId ? (
                    <span
                      key={v.id}
                      aria-current="page"
                      className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white"
                    >
                      v{v.version}
                    </span>
                  ) : (
                    <Link
                      key={v.id}
                      href={`/dashboard/reportes/${v.id}`}
                      className="rounded-full px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors duration-200 hover:bg-primary/10 hover:text-primary dark:hover:bg-primary/15"
                    >
                      v{v.version}
                    </Link>
                  ),
                )}
              </nav>
            ) : (
              <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">
                v{version}
              </span>
            )}
          </div>
        </div>
        {editable && (
          <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden className={`size-2 rounded-full ${status.dot}`} />
            <span className={saveState === 'error' ? 'text-destructive' : undefined}>{status.label}</span>
          </p>
        )}
      </div>

      {!editable && (
        <p className="rounded-lg bg-secondary px-3 py-2.5 text-[13px] text-muted-foreground">
          Este borrador no se puede editar en su estado actual.
        </p>
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl border border-border bg-card px-4 py-3 text-[13px] text-muted-foreground">
        <span>
          <b className="font-semibold text-foreground">{summary.sections}</b> secciones
        </span>
        <span>
          <b className="font-semibold text-violet-700 dark:text-primary">{summary.edited}</b>{' '}
          {summary.edited === 1 ? 'editada' : 'editadas'} por vos
        </span>
        {summary.manualPending > 0 && (
          <span>
            <b className="font-semibold text-amber-600 dark:text-amber-400">{summary.manualPending}</b> manual sin
            completar
          </span>
        )}
      </div>
    </header>
  )
}
