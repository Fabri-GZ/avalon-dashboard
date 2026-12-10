'use client'

import { useState } from 'react'
import {
  LuCheck as Check,
  LuChevronDown as ChevronDown,
  LuRotateCw as RotateCw,
  LuX as X,
} from 'react-icons/lu'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  conversionCategoryName,
  defaultConversionLabel,
  MAX_CONVERSION_LABEL_LENGTH,
  MAX_SECONDARY_CONVERSIONS,
  type GoogleConversionAction,
} from '@/lib/paid-media/conversions'
import { useGoogleConversions, type GoogleConversionsState } from '@/lib/paid-media/use-google-conversions'
import type { ConversionActionResultsConfig } from '@/lib/reportes/types'

const LABEL_CLASS = 'block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground'

const TRIGGER_CLASS =
  'flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-left text-sm text-foreground outline-none transition-colors hover:border-primary/30 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50'

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/15'

const TRAFFIC_ONLY_NOTE = 'Podés guardar la cuenta igual: el reporte sale solo con tráfico.'

function optionMeta(action: GoogleConversionAction): string {
  const category = conversionCategoryName(action.category)
  return action.primaryForGoal ? `${category} · Principal en Google` : category
}

// ---------------------------------------------------------------------------
// Primary picker, shared with the Reportes "no primary conversion" modal.
// ---------------------------------------------------------------------------

interface PrimaryPickerProps {
  actions: GoogleConversionAction[]
  value: string | null
  onChange: (resourceName: string | null) => void
  /** Shown in the trigger when the saved primary is not in the list anymore. */
  fallbackLabel?: string
  /** Offers "Sin conversión principal" first (the account sheet). */
  allowNone?: boolean
  /** Portaled content must sit above the surface it opens from. */
  contentClassName?: string
  autoFocus?: boolean
}

export function PrimaryConversionPicker({
  actions,
  value,
  onChange,
  fallbackLabel,
  allowNone = false,
  contentClassName = 'z-[70]',
  autoFocus = false,
}: PrimaryPickerProps) {
  const selected = actions.find((a) => a.resourceName === value) ?? null
  const triggerText = selected?.name ?? (value ? (fallbackLabel ?? value) : null)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-autofocus={autoFocus ? true : undefined} className={TRIGGER_CLASS}>
        <span className={`min-w-0 break-words ${triggerText ? 'font-medium' : 'text-muted-foreground'}`}>
          {triggerText ?? 'Elegí una conversión'}
        </span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className={`${contentClassName} max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto border-border p-1.5 shadow-lg`}
      >
        {allowNone && (
          <DropdownMenuItem
            onSelect={() => onChange(null)}
            className="flex items-start gap-3 rounded-lg px-3 py-2.5 focus:bg-secondary focus:text-foreground"
          >
            <div className="min-w-0 flex-1 leading-snug">
              <div className="text-sm font-medium text-foreground">Sin conversión principal</div>
              <div className="mt-1 text-[11px] text-muted-foreground">El reporte sale solo con tráfico</div>
            </div>
            {value === null && <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
          </DropdownMenuItem>
        )}
        {actions.map((a) => {
          const active = a.resourceName === value
          return (
            <DropdownMenuItem
              key={a.resourceName}
              onSelect={() => onChange(a.resourceName)}
              className={`flex items-start gap-3 rounded-lg px-3 py-2.5 ${
                active
                  ? 'bg-primary/5 shadow-[inset_2px_0_0_0_var(--primary)] focus:bg-primary/10'
                  : 'focus:bg-secondary focus:text-foreground'
              }`}
            >
              <div className="min-w-0 flex-1 leading-snug">
                <div className="break-words text-sm font-medium text-foreground">{a.name}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">{optionMeta(a)}</div>
              </div>
              {active && <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ---------------------------------------------------------------------------
// Load states, shared with the modal.
// ---------------------------------------------------------------------------

export function ConversionsLoading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Cargando conversiones">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="h-10 w-full rounded-lg" />
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-10 w-full rounded-lg" />
    </div>
  )
}

export function ConversionsError({
  state,
  onRetry,
}: {
  state: Extract<GoogleConversionsState, { ok: false }>
  onRetry: () => void
}) {
  const notConfigured = state.code === 'not_configured'
  return (
    <div role="alert" className="space-y-3 rounded-lg bg-secondary px-4 py-3.5">
      <p className="text-[12.5px] leading-relaxed text-foreground">
        {notConfigured ? 'La lista de conversiones de Google todavía no está configurada.' : state.message}
      </p>
      <p className="text-[11.5px] leading-relaxed text-muted-foreground">{TRAFFIC_ONLY_NOTE}</p>
      {!notConfigured && (
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5" onClick={onRetry}>
          <RotateCw aria-hidden className="size-3.5" /> Reintentar
        </Button>
      )}
    </div>
  )
}

export const NO_CONVERSIONS_MESSAGE =
  'Esta cuenta no tiene acciones de conversión activas en Google Ads. El reporte va a salir solo con tráfico.'

// ---------------------------------------------------------------------------
// The account sheet field (S5).
// ---------------------------------------------------------------------------

interface Draft {
  primary: string | null
  label: string
  /** The user typed in "Nombre en el reporte": changing the primary keeps it. */
  labelEdited: boolean
  secondaries: string[]
}

function labelFor(
  resourceName: string,
  actions: GoogleConversionAction[],
  saved: ConversionActionResultsConfig | null,
): string {
  const action = actions.find((a) => a.resourceName === resourceName)
  if (action) return defaultConversionLabel(action)
  return saved?.labels?.[resourceName] ?? resourceName
}

function draftFromSaved(saved: ConversionActionResultsConfig | null, actions: GoogleConversionAction[]): Draft {
  if (!saved) return { primary: null, label: '', labelEdited: false, secondaries: [] }
  const suggested = labelFor(saved.primaryIndicator, actions, null)
  const label = saved.labels?.[saved.primaryIndicator] ?? suggested
  return {
    primary: saved.primaryIndicator,
    label,
    labelEdited: label !== suggested,
    secondaries: saved.secondaryIndicators ?? [],
  }
}

function configFromDraft(
  draft: Draft,
  actions: GoogleConversionAction[],
  saved: ConversionActionResultsConfig | null,
): ConversionActionResultsConfig | null {
  if (!draft.primary) return null
  const labels: Record<string, string> = {
    [draft.primary]: draft.label.trim() || labelFor(draft.primary, actions, saved),
  }
  for (const rn of draft.secondaries) labels[rn] = labelFor(rn, actions, saved)
  return {
    mode: 'conversion_action',
    primaryIndicator: draft.primary,
    secondaryIndicators: draft.secondaries,
    labels,
  }
}

interface FieldProps {
  /** Null while creating: the listing needs the saved account id. */
  accountId: string | null
  /** Called on every user edit with the config to save (null = traffic only). */
  onChange: (config: ConversionActionResultsConfig | null) => void
}

export function GoogleConversionsField({ accountId, onChange }: FieldProps) {
  return (
    <div className="space-y-2">
      <p className={LABEL_CLASS}>Conversiones del reporte</p>
      {accountId ? (
        <LoadedField accountId={accountId} onChange={onChange} />
      ) : (
        <p className="rounded-lg bg-secondary px-4 py-3.5 text-[12px] leading-relaxed text-muted-foreground">
          Guardá la cuenta para elegir sus conversiones.
        </p>
      )}
    </div>
  )
}

function LoadedField({ accountId, onChange }: { accountId: string; onChange: FieldProps['onChange'] }) {
  const { state, retry } = useGoogleConversions(accountId)

  if ('status' in state) return <ConversionsLoading />
  if (state.ok === false) return <ConversionsError state={state} onRetry={retry} />
  if (state.actions.length === 0 && !state.current) {
    return (
      <p className="rounded-lg bg-secondary px-4 py-3.5 text-[12px] leading-relaxed text-muted-foreground">
        {NO_CONVERSIONS_MESSAGE}
      </p>
    )
  }
  return <ConversionsEditor actions={state.actions} saved={state.current} onChange={onChange} />
}

function ConversionsEditor({
  actions,
  saved,
  onChange,
}: {
  actions: GoogleConversionAction[]
  saved: ConversionActionResultsConfig | null
  onChange: FieldProps['onChange']
}) {
  // Mounted once per successful load, so the saved config seeds it directly.
  // Every edit is a plain state update: nothing here changes a `key` or
  // unmounts the lists, so the sheet's scroll position never resets.
  const [draft, setDraft] = useState<Draft>(() => draftFromSaved(saved, actions))

  function update(next: Draft) {
    setDraft(next)
    onChange(configFromDraft(next, actions, saved))
  }

  function choosePrimary(rn: string | null) {
    if (rn === draft.primary) return
    if (rn === null) {
      update({ primary: null, label: '', labelEdited: false, secondaries: [] })
      return
    }
    update({
      primary: rn,
      label: draft.labelEdited ? draft.label : labelFor(rn, actions, saved),
      labelEdited: draft.labelEdited,
      // The new primary cannot also be a secondary.
      secondaries: draft.secondaries.filter((s) => s !== rn),
    })
  }

  function toggleSecondary(rn: string, checked: boolean) {
    const has = draft.secondaries.includes(rn)
    if (checked && (has || draft.secondaries.length >= MAX_SECONDARY_CONVERSIONS)) return
    if (!checked && !has) return
    update({
      ...draft,
      secondaries: checked ? [...draft.secondaries, rn] : draft.secondaries.filter((s) => s !== rn),
    })
  }

  const full = draft.secondaries.length >= MAX_SECONDARY_CONVERSIONS
  const suggested = draft.primary ? labelFor(draft.primary, actions, saved) : ''

  return (
    <div className="space-y-4">
      {/* Conversión principal */}
      <section className="space-y-4 rounded-lg border border-border p-4">
        <div className="space-y-2">
          <p className={LABEL_CLASS}>Conversión principal</p>
          <PrimaryConversionPicker
            actions={actions}
            value={draft.primary}
            onChange={choosePrimary}
            fallbackLabel={draft.primary ? saved?.labels?.[draft.primary] : undefined}
            allowNone
          />
          {!draft.primary && (
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Sin conversión principal, el reporte sale solo con tráfico.
            </p>
          )}
        </div>

        {draft.primary && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <label htmlFor="conversion-report-label" className={LABEL_CLASS}>
                Nombre en el reporte
              </label>
              {!draft.labelEdited && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  Sugerido
                </span>
              )}
            </div>
            <input
              id="conversion-report-label"
              value={draft.label}
              maxLength={MAX_CONVERSION_LABEL_LENGTH}
              onChange={(e) => update({ ...draft, label: e.target.value, labelEdited: true })}
              placeholder={suggested}
              autoComplete="off"
              className={INPUT_CLASS}
            />
          </div>
        )}
      </section>

      {/* Conversiones secundarias */}
      <section className="space-y-3 rounded-lg border border-border p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className={LABEL_CLASS}>Conversiones secundarias</p>
          <span className="text-[11px] text-muted-foreground">
            {draft.secondaries.length} de {MAX_SECONDARY_CONVERSIONS}
          </span>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger disabled={!draft.primary} className={TRIGGER_CLASS}>
            <span className="text-muted-foreground">
              {!draft.primary
                ? 'Elegí primero la principal'
                : full
                  ? 'Ya elegiste 3'
                  : `Elegí hasta ${MAX_SECONDARY_CONVERSIONS}`}
            </span>
            <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="z-[70] max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto border-border p-1.5 shadow-lg"
          >
            {actions.map((a) => {
              const isPrimary = a.resourceName === draft.primary
              const checked = draft.secondaries.includes(a.resourceName)
              const disabled = isPrimary || (full && !checked)
              return (
                <DropdownMenuCheckboxItem
                  key={a.resourceName}
                  checked={checked}
                  disabled={disabled}
                  // Keeps the menu open across toggles (Radix closes it on
                  // select by default, which also moved focus and scroll).
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(v) => toggleSecondary(a.resourceName, v === true)}
                  // The primitive's own check indicator is hidden: the box
                  // below mirrors the CheckBox used across the dashboard.
                  className="items-start gap-3 rounded-lg px-3 py-2.5 focus:bg-secondary focus:text-foreground [&>span:first-child]:hidden"
                >
                  <span
                    aria-hidden
                    className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border-[1.5px] ${
                      checked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40'
                    }`}
                  >
                    {checked && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <div className="min-w-0 flex-1 leading-snug">
                    <div className="break-words text-sm font-medium text-foreground">{a.name}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      {isPrimary ? 'Es la principal' : `En el reporte: ${defaultConversionLabel(a)}`}
                    </div>
                  </div>
                </DropdownMenuCheckboxItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {draft.secondaries.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {draft.secondaries.map((rn) => {
              const label = labelFor(rn, actions, saved)
              return (
                <li
                  key={rn}
                  className="flex max-w-full items-center gap-1.5 rounded-full border border-border bg-secondary py-1 pr-1 pl-3 text-[12px] text-foreground"
                >
                  <span className="min-w-0 break-words">{label}</span>
                  <button
                    type="button"
                    onClick={() => toggleSecondary(rn, false)}
                    aria-label={`Quitar ${label}`}
                    className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X aria-hidden className="size-3" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
