'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuSearch as Search, LuSlidersHorizontal as SlidersHorizontal } from 'react-icons/lu'
import { ClientesFilterSheet } from './ClientesFilterSheet'
import { PlatformSwitch } from './PlatformSwitch'
import { SHORTCUT_HINT_CLASS, useSearchShortcut } from '@/hooks/useSearchShortcut'
import type { ClientesFilters } from '@/lib/paid-media/filters'
import { resolvePlatform, type PlatformCounts } from '@/lib/paid-media/platform'
import type { ManagementStatus } from '@/lib/paid-media/types'

// Same slot CrmTopbar, InsightsTopbar and ReportesTopbar portal into: search
// and filters live in the dashboard header, not in a band under it.
const HEADER_SLOT_ID = 'dashboard-header-slot'

interface Props {
  /** Filtros ya aplicados (los que `page.tsx` usó server-side). */
  draft: ClientesFilters
  /** Fires exactly one navigation, regardless of how many dimensions changed. */
  onApply: (draft: ClientesFilters) => void
  statuses: ManagementStatus[]
  operators: string[]
  platformCounts: PlatformCounts
  total: number
}

function Controls({ draft, onApply, statuses, operators, platformCounts, total }: Props) {
  const [localSearch, setLocalSearch] = useState(draft.q)
  const [sheetOpen, setSheetOpen] = useState(false)
  const { inputRef, shortcutHint } = useSearchShortcut()

  // Search stays debounced + push-on-type (D-D): it is a continuous
  // control, unlike the discrete selects "Aplicar" is meant to collapse.
  useEffect(() => {
    const id = setTimeout(() => {
      if (localSearch !== draft.q) onApply({ ...draft, q: localSearch })
    }, 250)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch])

  // Estado y operador no se ven en la cabecera (se configuran dentro del
  // sheet), así que el botón tiene que decir cuántos están activos: sin eso,
  // una lista filtrada es indistinguible de una lista completa. La plataforma
  // no cuenta: siempre hay una elegida y el PlatformSwitch ya la muestra.
  const activeCount = [draft.status, draft.operator].filter(Boolean).length

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      {/* Plataforma: el filtro `platform` de siempre, ahora como switch
          compartido con Reportes (cookie `pm_platform`). Una sola navegación
          por el mismo `onApply` que usa el resto de los filtros. */}
      <PlatformSwitch
        value={resolvePlatform(draft.platform, null)}
        counts={platformCounts}
        onChange={(platform) => onApply({ ...draft, platform })}
      />

      {/* Search — se queda en la cabecera, fuera del sheet. */}
      <div className="relative w-40 sm:w-44 lg:w-56">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          placeholder="Buscar cliente…"
          // Placeholder at full muted opacity, not /70: the extra transparency
          // drops it under 4.5:1 in dark. Same call as ReportesTopbar.
          //
          // `text-foreground` no es decorativo: `body` no declara `color`, así
          // que sin esto el input se cae al negro por defecto del navegador y
          // en dark se tipea oscuro sobre oscuro.
          className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-2 focus:ring-primary/15 lg:pr-12"
        />
        <kbd className={SHORTCUT_HINT_CLASS}>{shortcutHint}</kbd>
      </div>

      {/* Un solo punto de entrada a los filtros, igual en desktop y en mobile.
          Antes desktop mostraba tres `Select` sueltos más un "Aplicar" propio;
          el sheet ya hacía lo mismo en mobile, así que ahora los dos comparten
          la misma pantalla y el mismo comportamiento diferido. */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="relative flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground lg:px-3 hover:border-primary duration-150 ease-in"
        aria-label={activeCount > 0 ? `Filtros (${activeCount} activos)` : 'Filtros'}
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span className="hidden lg:inline">Filtrar</span>
        {activeCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
            {activeCount}
          </span>
        )}
      </button>

      {/* Total — desktop */}
      <div className="hidden items-baseline gap-1 border-l border-border pl-3 md:flex">
        <span className="text-lg font-bold tabular-nums leading-none text-foreground">{total}</span>
        <span className="text-xs text-muted-foreground">{total === 1 ? 'cliente' : 'clientes'}</span>
      </div>

      {sheetOpen && (
        <ClientesFilterSheet
          draft={draft}
          statuses={statuses}
          operators={operators}
          onApply={onApply}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </div>
  )
}

export function ClientesTopbar(props: Props) {
  const [host, setHost] = useState<HTMLElement | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHost(document.getElementById(HEADER_SLOT_ID))
  }, [])

  if (!host) return null
  return createPortal(<Controls {...props} />, host)
}
