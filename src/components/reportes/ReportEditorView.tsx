'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import {
  renderReportAction,
  saveReportTextAction,
  saveSubastaTextAction,
  type ReportActionError,
  type SaveTextResult,
} from '@/app/actions/report-actions'
import { Button } from '@/components/ui/button'
import { useJobPolling } from '@/hooks/useJobPolling'
import { periodLabel } from '@/lib/reportes/format'
import { GOOGLE_LINE_SECTIONS } from '@/lib/reportes/lines-format'
import { READING_SECTIONS } from '@/lib/reportes/reading-format'
import { buildSendContext } from '@/lib/reportes/renders'
import { SUBASTA_SECTION_KEY } from '@/lib/reportes/subasta-format'
import type { ClientRecipients, Report, ReportText } from '@/lib/reportes/types'
import { GenerationBlocker } from './GenerationBlocker'
import { RenderResultModal } from './RenderResultModal'
import { ReportEditorHeader, type SaveState } from './ReportEditorHeader'
import { ReportRenderHistory, type RenderHistoryItem } from './ReportRenderHistory'
import { ReportTextSection } from './ReportTextSection'
import { NumberedSection } from './SectionChrome'
import { SendReportDialog } from './SendReportDialog'
import { SubastaSection } from './SubastaSection'

const SAVE_DEBOUNCE_MS = 800
const RENDER_TTL_MS = 180_000
const isActive = (r: RenderHistoryItem) => r.status === 'pending' || r.status === 'running'
// Debounce slot of the manual auction section (it may have no report_texts row yet).
const SUBASTA_SLOT = '__subasta'
// The auction section goes where the render draws it: right before the readings.
const SUBASTA_BEFORE_KEY = 'fortalezas'

interface RenderPollRow {
  report_url: string | null
  pdf_url: string | null
}

const SAVE_ERRORS: Partial<Record<ReportActionError, string>> = {
  not_editable: 'Este borrador ya no se puede editar',
  not_found: 'No se encontró la sección. Recargá la página',
  invalid_value: 'El texto es demasiado largo (máximo 10.000 caracteres)',
  unauthorized: 'No tenés permisos para editar este reporte',
}

interface Props {
  report: Pick<
    Report,
    'id' | 'account_id' | 'account_name' | 'period_year' | 'period_month' | 'version' | 'status'
  >
  initialTexts: ReportText[]
  versions: { id: string; version: number }[]
  initialRenders: RenderHistoryItem[]
  /** `reports.report_data`, for the rationale metric chips. */
  reportData?: unknown
  /** Complete versions of the same account + period, with renders and deliveries. */
  periodReports: Report[]
  /** The client's fixed recipients; null when the account has no client. */
  recipients: ClientRecipients | null
  /** The recipients query failed: sending is blocked instead of showing "sin mail". */
  recipientsError?: boolean
  /** `ad_accounts.platform` of the report's account; Google adds the list editors and the auction form. */
  platform?: string | null
}

/**
 * Container for the draft editor. Each section keeps its own 800ms debounce so
 * typing in one never delays another; the header aggregates them into a single
 * save state. Texts equal to the AI text are saved as `null` (not "edited").
 */
export function ReportEditorView({
  report,
  initialTexts,
  versions,
  initialRenders,
  reportData,
  periodReports,
  recipients,
  recipientsError = false,
  platform = null,
}: Props) {
  const router = useRouter()
  const editable = report.status === 'draft_ready'
  const isGoogle = platform === 'google'
  // Google's manual auction section has its own form, outside the AI sections.
  const subastaRow = isGoogle ? initialTexts.find((t) => t.section_key === SUBASTA_SECTION_KEY) : undefined
  const sectionTexts = useMemo(
    () => (isGoogle ? initialTexts.filter((t) => t.section_key !== SUBASTA_SECTION_KEY) : initialTexts),
    [isGoogle, initialTexts],
  )
  const subastaIndex = isGoogle
    ? (() => {
        const i = sectionTexts.findIndex((t) => t.section_key === SUBASTA_BEFORE_KEY)
        return i === -1 ? sectionTexts.length : i
      })()
    : -1
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialTexts.map((t) => [t.id, t.edited_text ?? t.ai_text])),
  )
  const [edited, setEdited] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(initialTexts.map((t) => [t.id, t.edited_text !== null])),
  )
  const [subastaValue, setSubastaValue] = useState(() =>
    subastaRow ? (subastaRow.edited_text ?? subastaRow.ai_text) : '',
  )
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [renders, setRenders] = useState(initialRenders)
  const [starting, setStarting] = useState(false)
  // Render being polled; resumes one that was already active on page load.
  const [pollId, setPollId] = useState<string | null>(
    () => initialRenders.find(isActive)?.id ?? null,
  )
  const [result, setResult] = useState<(RenderPollRow & { renderId: string }) | null>(null)
  // Render handed to the send dialog; the result modal waits behind it.
  const [sendRenderId, setSendRenderId] = useState<string | null>(null)
  // Deliveries recorded in this session, so the resend warning is current.
  const [sentIds, setSentIds] = useState<string[]>([])
  // Locked from the DB state of the renders, so it also holds after a poll timeout.
  const rendering = starting || renders.some(isActive)

  // Only render what is already saved: the render snapshots the DB texts.
  const renderDisabled = !editable || rendering || (saveState !== 'idle' && saveState !== 'saved')

  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const inflight = useRef(0)
  const failed = useRef(false)
  // Latest value per section, so a flush on unmount sends what is in the textarea.
  const latest = useRef<Record<string, string>>(values)

  // Runs one save and folds it into the header's aggregated save state.
  const track = useCallback(async (save: () => Promise<SaveTextResult>): Promise<boolean> => {
    inflight.current += 1
    setSaveState('saving')
    // A thrown action (network) must not leave the state stuck in "Guardando…".
    const res = await save().catch(() => ({ success: false as const, error: undefined }))
    inflight.current -= 1

    if (!res.success) {
      failed.current = true
      setSaveState('error')
      toast.error((res.error && SAVE_ERRORS[res.error]) ?? 'No se pudo guardar el cambio')
      return false
    }
    if (inflight.current === 0 && Object.keys(timers.current).length === 0) {
      setSaveState(failed.current ? 'error' : 'saved')
    }
    return true
  }, [])

  const persist = useCallback(
    async (text: ReportText, value: string): Promise<boolean> => {
      const next = value.trim() === '' || value === text.ai_text ? null : value
      const ok = await track(() => saveReportTextAction(text.id, next))
      if (ok) setEdited((prev) => ({ ...prev, [text.id]: next !== null }))
      return ok
    },
    [track],
  )

  // Saves one debounce slot: an AI section by id, or the auction form.
  const persistSlot = useCallback(
    (slot: string, value: string): Promise<boolean> => {
      if (slot === SUBASTA_SLOT) return track(() => saveSubastaTextAction(report.id, value))
      const text = initialTexts.find((t) => t.id === slot)
      return text ? persist(text, value) : Promise.resolve(true)
    },
    [track, persist, initialTexts, report.id],
  )

  function scheduleSlot(slot: string, value: string) {
    latest.current[slot] = value
    failed.current = false
    setSaveState('dirty')

    clearTimeout(timers.current[slot])
    timers.current[slot] = setTimeout(() => {
      delete timers.current[slot]
      void persistSlot(slot, value)
    }, SAVE_DEBOUNCE_MS)
  }

  function schedule(text: ReportText, value: string) {
    setValues((prev) => ({ ...prev, [text.id]: value }))
    scheduleSlot(text.id, value)
  }

  function scheduleSubasta(value: string) {
    setSubastaValue(value)
    scheduleSlot(SUBASTA_SLOT, value)
  }

  // Saves every pending debounce right now; false if any save failed.
  async function flushPending() {
    const saves = Object.keys(timers.current).map((slot) => {
      clearTimeout(timers.current[slot])
      delete timers.current[slot]
      return persistSlot(slot, latest.current[slot])
    })
    return (await Promise.all(saves)).every(Boolean)
  }

  async function handleRender() {
    setStarting(true)
    try {
      if (!(await flushPending())) return
      const res = await renderReportAction(report.id).catch(() => null)
      if (!res || !res.ok) {
        toast.error(res?.message ?? 'No se pudo iniciar la generación')
        return
      }
      setRenders((prev) => [
        {
          id: res.renderId,
          public_id: res.publicId,
          status: 'pending',
          report_url: null,
          pdf_url: null,
          error: null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ])
      setPollId(res.renderId)
    } finally {
      setStarting(false)
    }
  }

  const finishRender = (patch: Partial<RenderHistoryItem>) =>
    setRenders((prev) => prev.map((r) => (r.id === pollId ? { ...r, ...patch } : r)))

  useJobPolling<RenderPollRow>(
    pollId,
    {
      onDone: (row) => {
        finishRender({ status: 'done', report_url: row.report_url, pdf_url: row.pdf_url })
        setPollId(null)
        if (pollId) setResult({ ...row, renderId: pollId })
      },
      onError: (message, reason) => {
        // On timeout the row is still pending in the DB: only stop watching.
        if (reason === 'job') finishRender({ status: 'error', error: message })
        setPollId(null)
        toast.error(
          reason === 'job' ? message : 'La generación tarda más de lo normal. Recargá en un rato.',
        )
      },
    },
    {
      table: 'report_renders',
      select: 'status, report_url, pdf_url, error',
      getDone: (row) => row as unknown as RenderPollRow,
      ttlMs: RENDER_TTL_MS,
    },
  )

  // Leaving the page with a pending debounce must not drop the edit.
  useEffect(() => {
    const pending = timers.current
    const values = latest
    return () => {
      for (const [slot, timer] of Object.entries(pending)) {
        clearTimeout(timer)
        void persistSlot(slot, values.current[slot])
      }
    }
  }, [persistSlot])

  // Same context the reports list builds, with this report's renders taken from
  // the live state (the one just finished is not in the server data).
  const sendTarget = useMemo(() => {
    const render = sendRenderId ? renders.find((r) => r.id === sendRenderId) : null
    if (!render) return null
    const deliveries = new Map(
      periodReports.flatMap((r) => r.report_renders ?? []).map((rn) => [rn.id, rn.report_deliveries ?? []]),
    )
    const reports = periodReports.map((r) =>
      r.id !== report.id
        ? r
        : {
            ...r,
            report_renders: renders.map((rn) => ({
              id: rn.id,
              status: rn.status,
              report_url: rn.report_url,
              pdf_url: rn.pdf_url,
              public_id: rn.public_id,
              created_at: rn.created_at,
              report_deliveries: [
                ...(deliveries.get(rn.id) ?? []),
                ...(rn.id === sendRenderId ? sentIds.map((id) => ({ id, status: 'sent' as const })) : []),
              ],
            })),
          },
    )
    return {
      clientName: recipients?.name ?? report.account_name,
      to: recipients?.reportEmail ?? null,
      cc: recipients?.ccEmails ?? [],
      ...buildSendContext(reports, report.account_id, {
        year: report.period_year,
        month: report.period_month,
      }),
      // The dialog sends the render that was just finished, not another version.
      versions: [{ renderId: render.id, version: report.version, renderedAt: render.created_at }],
    }
  }, [sendRenderId, renders, periodReports, sentIds, recipients, report])

  function handleSend() {
    if (recipientsError) {
      toast.error('No se pudieron cargar los destinatarios. Recargá la página.')
      return
    }
    setSendRenderId(result?.renderId ?? null)
  }

  // Blocks in report order, each numbered: the auction form goes before the
  // readings, and Google's fortalezas + oportunidades share one "Lecturas" block.
  type Block =
    | { kind: 'text'; text: ReportText }
    | { kind: 'subasta' }
    | { kind: 'readings'; texts: ReportText[] }
  const blocks: Block[] = []
  sectionTexts.forEach((text, index) => {
    if (index === subastaIndex) blocks.push({ kind: 'subasta' })
    const last = blocks[blocks.length - 1]
    if (isGoogle && READING_SECTIONS.has(text.section_key)) {
      if (last?.kind === 'readings') last.texts.push(text)
      else blocks.push({ kind: 'readings', texts: [text] })
    } else {
      blocks.push({ kind: 'text', text })
    }
  })
  if (subastaIndex === sectionTexts.length) blocks.push({ kind: 'subasta' })

  const summary = {
    sections: sectionTexts.length + (isGoogle ? 1 : 0),
    edited: sectionTexts.filter((t) => edited[t.id]).length,
    manualPending: isGoogle && subastaValue.trim() === '' ? 1 : 0,
  }

  const textSection = (text: ReportText, extra: { number?: string; reading?: 'success' | 'warning' }) => (
    <ReportTextSection
      key={text.id}
      text={text}
      value={values[text.id] ?? text.ai_text}
      edited={edited[text.id] ?? false}
      readOnly={!editable || rendering}
      onChange={(v) => schedule(text, v)}
      onRestore={() => schedule(text, text.ai_text)}
      reportData={reportData}
      lineFormat={isGoogle && GOOGLE_LINE_SECTIONS.has(text.section_key)}
      {...extra}
    />
  )

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-9 text-foreground">
      <ReportEditorHeader
        accountName={report.account_name}
        year={report.period_year}
        month={report.period_month}
        version={report.version}
        versions={versions}
        currentId={report.id}
        editable={editable}
        saveState={saveState}
        platform={platform}
        summary={summary}
      />

      {sectionTexts.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">
          Este borrador todavía no tiene secciones de texto.
        </p>
      ) : (
        blocks.map((block, index) => {
          const number = String(index + 1).padStart(2, '0')
          if (block.kind === 'subasta') {
            return (
              <NumberedSection key="subasta" number={number}>
                <SubastaSection
                  value={subastaValue}
                  clientName={report.account_name}
                  readOnly={!editable || rendering}
                  onChange={scheduleSubasta}
                />
              </NumberedSection>
            )
          }
          if (block.kind === 'readings') {
            return (
              <NumberedSection key={block.texts[0].id} number={number}>
                <div className="space-y-4">
                  <h2 className="font-poppins text-lg font-semibold text-foreground">Lecturas del mes</h2>
                  {block.texts.map((text) =>
                    textSection(text, { reading: text.section_key === 'fortalezas' ? 'success' : 'warning' }),
                  )}
                </div>
              </NumberedSection>
            )
          }
          return textSection(block.text, { number })
        })
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Revisaste el borrador. Al generar se congela el texto actual y se publica el reporte final.
        </p>
        <Button
          className="h-10 w-full shrink-0 text-sm font-bold sm:w-auto"
          disabled={renderDisabled}
          onClick={handleRender}
        >
          {rendering ? 'Generando…' : 'Generar reporte final'}
        </Button>
      </div>

      <ReportRenderHistory renders={renders} />

      {rendering && (
        <GenerationBlocker
          label="Generando reporte final"
          accountName={report.account_name}
          periodLabel={periodLabel(report.period_year, report.period_month)}
        />
      )}

      {result?.report_url && !sendTarget && (
        <RenderResultModal
          accountName={report.account_name}
          periodLabel={periodLabel(report.period_year, report.period_month)}
          reportUrl={result.report_url}
          pdfUrl={result.pdf_url}
          onSend={handleSend}
          onClose={() => setResult(null)}
        />
      )}

      {sendTarget && (
        <SendReportDialog
          {...sendTarget}
          onSent={(_renderId, deliveryId) => {
            setSentIds((prev) => [...prev, deliveryId])
            setSendRenderId(null)
            setResult(null)
            // Sending closes the flow: back to the reports list.
            router.push('/dashboard/reportes')
          }}
          onClose={() => setSendRenderId(null)}
        />
      )}
    </div>
  )
}
