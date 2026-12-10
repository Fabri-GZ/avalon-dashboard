'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { LuLoader } from 'react-icons/lu'
import { Button } from '@/components/ui/button'
import {
  ConversionsError,
  ConversionsLoading,
  NO_CONVERSIONS_MESSAGE,
  PrimaryConversionPicker,
} from '@/components/paid-media/GoogleConversionsField'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { saveGoogleConversionsAction } from '@/app/actions/google-conversions-actions'
import { defaultConversionLabel } from '@/lib/paid-media/conversions'
import { useGoogleConversions } from '@/lib/paid-media/use-google-conversions'

interface Props {
  accountId: string
  accountName: string
  /** Dispatch as today, the report goes out with traffic only. */
  onTrafficOnly: () => void
  /** The primary was saved: dispatch now. */
  onSavedAndGenerate: () => void
  onCancel: () => void
}

const TITLE_ID = 'missing-primary-title'

// The detail sheet in Clientes is local state (no URL), so the link can only
// land on the Google list; the user opens the client from there.
const CLIENTES_HREF = '/dashboard/paid-media/clientes?platform=google'

/**
 * S3: Generar on a Google account without a primary conversion. Same shell as
 * RegenerateConfirmModal (portal, z-[90], focus trap, Escape and backdrop
 * cancel). Picking a primary saves it with its suggested report name; the
 * secondaries stay in the account sheet.
 */
export function MissingPrimaryConversionModal({
  accountId,
  accountName,
  onTrafficOnly,
  onSavedAndGenerate,
  onCancel,
}: Props) {
  const { containerRef, trapTab } = useFocusTrap<HTMLDivElement>()
  const { state, retry } = useGoogleConversions(accountId)
  const [primary, setPrimary] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // A Radix menu open inside handles its own Escape first.
      if (e.key === 'Escape' && !e.defaultPrevented && !saving) onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel, saving])

  const actions = !('status' in state) && state.ok ? state.actions : []
  const chosen = actions.find((a) => a.resourceName === primary) ?? null
  const label = chosen ? defaultConversionLabel(chosen) : null

  async function saveAndGenerate() {
    if (!chosen || !label) return
    setSaving(true)
    setSaveError(null)
    const res = await saveGoogleConversionsAction(accountId, {
      mode: 'conversion_action',
      primaryIndicator: chosen.resourceName,
      secondaryIndicators: [],
      labels: { [chosen.resourceName]: label },
    }).catch(() => ({ ok: false as const, message: 'No se pudo conectar con el servidor. Probá de nuevo.' }))
    setSaving(false)
    if (res.ok === false) {
      setSaveError(res.message)
      return
    }
    onSavedAndGenerate()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4"
      onClick={saving ? undefined : onCancel}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        className="animate-sheet-fade w-full max-w-[460px] rounded-xl bg-card text-card-foreground shadow-lg"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={trapTab}
      >
        <div className="border-b border-border px-5 pt-4 pb-3">
          <h2 id={TITLE_ID} className="text-base font-semibold leading-snug">
            {accountName} no tiene conversión principal
          </h2>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            Sin conversión principal, el reporte sale solo con tráfico: impresiones, clics, CTR y costo por clic.
          </p>

          {'status' in state ? (
            <ConversionsLoading />
          ) : state.ok === false ? (
            <ConversionsError state={state} onRetry={retry} />
          ) : actions.length === 0 ? (
            <p className="rounded-lg bg-secondary px-4 py-3.5 text-[12px] leading-relaxed text-muted-foreground">
              {NO_CONVERSIONS_MESSAGE}
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Conversión principal
              </p>
              <PrimaryConversionPicker
                actions={actions}
                value={primary}
                onChange={setPrimary}
                contentClassName="z-[100]"
                autoFocus
              />
              {label && (
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  En el reporte va a decir <span className="font-semibold text-card-foreground">{label}</span>. Lo
                  podés cambiar en la ficha.
                </p>
              )}
            </div>
          )}

          <Link
            href={CLIENTES_HREF}
            className="inline-block text-[12px] font-medium text-primary underline-offset-4 hover:underline"
          >
            Elegir las secundarias en la ficha
          </Link>

          {saveError && (
            <p role="alert" className="text-[11.5px] text-destructive">
              {saveError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <Button
              variant="outline"
              className="h-10 flex-1 text-sm font-bold"
              onClick={onTrafficOnly}
              disabled={saving}
            >
              Generar solo con tráfico
            </Button>
            <Button className="h-10 flex-1 text-sm font-bold" onClick={saveAndGenerate} disabled={!chosen || saving}>
              {saving && <LuLoader aria-hidden className="animate-spin" />} Guardar y generar
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
