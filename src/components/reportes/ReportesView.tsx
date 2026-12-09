'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { toast } from 'react-toastify'
import { useJobPolling } from '@/hooks/useJobPolling'
import {
  containerVariants as _container,
  cardVariants as _card,
} from '@/app/components/Dashboard/data/dataProcessors'
import type {
  AccountOption,
  AccountRow,
  ClientRecipients,
  Report,
  ReportClientGroup,
  ReportFilter,
  ReportType,
} from '@/lib/reportes/types'
import { countByPlatform, type SwitchPlatform } from '@/lib/paid-media/platform'
import { periodLabel } from '@/lib/reportes/format'
import { buildSendContext, doneRenders } from '@/lib/reportes/renders'
import { ReportesTopbar } from './ReportesTopbar'
import { ReportHistory } from './ReportHistory'
import { ReportSheet } from './ReportSheet'
import { GenerationBlocker } from './GenerationBlocker'
import { GenerationResultModal } from './GenerationResultModal'
import { RegenerateConfirmModal } from './RegenerateConfirmModal'
import { MissingPrimaryConversionModal } from './MissingPrimaryConversionModal'
import { SendReportDialog } from './SendReportDialog'

const containerVariants = _container as Variants
const cardVariants = _card as Variants

const POLL_SELECT =
  'id, account_id, account_name, period_year, period_month, report_type, version, status, report_url, error, created_at, updated_at'

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

interface Props {
  accounts: AccountOption[]
  initialHistory: Report[]
  /** Fixed report recipients by `client_id`. */
  recipients: Record<string, ClientRecipients>
  /** The recipients query failed: sending is blocked instead of showing "sin mail". */
  recipientsError?: boolean
  /** PlatformSwitch choice resolved server-side (URL param, then cookie, then Meta). */
  initialPlatform: SwitchPlatform
}

// Label of the group for accounts without a client; always rendered last.
const NO_CLIENT_LABEL = 'Sin cliente'

/**
 * El resultado terminal de una generación, que es lo único que el modal
 * muestra. Un TTL vencido NO produce uno: el job no terminó, solo dejamos de
 * mirarlo.
 */
interface TerminalResult {
  kind: 'done' | 'error'
  report: Report
}

// A complete generation that hit an existing draft, waiting for the user to
// confirm creating a new version (nothing has been created yet).
interface PendingRegenerate {
  accountId: string
  year: number
  month: number
  latestVersion: number
}

// A Google summary generation held until the user picks a primary conversion
// or chooses traffic only (S3).
interface PendingConversion {
  accountId: string
  year: number
  month: number
  reportType: ReportType
}

// The drafts workflow (n8n + LLM) runs longer than the small report.
const COMPLETE_TTL_MS = 300_000

export function ReportesView({
  accounts,
  initialHistory,
  recipients,
  recipientsError = false,
  initialPlatform,
}: Props) {
  const reducedMotion = useReducedMotion()
  const router = useRouter()
  const [reports, setReports] = useState<Report[]>(initialHistory)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [result, setResult] = useState<TerminalResult | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ReportFilter>('todas')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [preselect, setPreselect] = useState<string | null>(null)
  const [regenerate, setRegenerate] = useState<PendingRegenerate | null>(null)
  const [sendAccountId, setSendAccountId] = useState<string | null>(null)
  const [platform, setPlatform] = useState<SwitchPlatform>(initialPlatform)
  const [pendingConversion, setPendingConversion] = useState<PendingConversion | null>(null)
  // Primaries saved from the modal in this visit, so a second Generar does not
  // ask again before the revalidated props arrive.
  const [savedPrimaryIds, setSavedPrimaryIds] = useState<ReadonlySet<string>>(() => new Set())

  // The list, the sheet picker and the switch counts follow the platform; the
  // full `accounts` list stays the lookup for job/send flows, which can refer
  // to any account (e.g. a job polled after switching platforms).
  const platformAccounts = useMemo(() => accounts.filter((a) => a.platform === platform), [accounts, platform])
  const platformCounts = useMemo(() => countByPlatform(accounts), [accounts])

  // Every account is already loaded, so switching filters in memory and only
  // mirrors the choice in `?platform=` (the cookie is written by the switch).
  // `history.replaceState` keeps the URL shareable without a server round trip
  // or a new history entry; Next syncs it with `useSearchParams`.
  function changePlatform(next: SwitchPlatform) {
    setPlatform(next)
    const url = new URL(window.location.href)
    url.searchParams.set('platform', next)
    window.history.replaceState(null, '', url)
  }

  const upsertLocal = (r: Report) =>
    setReports((prev) => {
      const i = prev.findIndex((x) => x.id === r.id)
      if (i === -1) return [r, ...prev]
      const next = [...prev]
      // Polled rows come without the embedded renders: keep the ones we have.
      next[i] = { ...r, report_renders: r.report_renders ?? prev[i].report_renders }
      return next
    })

  // La fila que se está generando, para que el blocker pueda nombrar cuenta y
  // período. Sale de `reports` y no de un state aparte porque `handleGenerate`
  // ya la inserta ahí antes de arrancar el polling: duplicarla en otro state
  // sería una segunda fuente de verdad que hay que mantener sincronizada.
  const activeReport = useMemo(
    () => (activeJobId ? (reports.find((r) => r.id === activeJobId) ?? null) : null),
    [activeJobId, reports],
  )

  useJobPolling<Report>(
    activeJobId,
    {
      onDone: (report) => {
        upsertLocal(report)
        setActiveJobId(null)
        // A finished complete draft goes straight to the editor.
        if (report.status === 'draft_ready') {
          router.push(`/dashboard/reportes/${report.id}`)
          return
        }
        // El modal reemplaza al toast para los finales: es la superficie que
        // ofrece "Ver reporte" y "Reintentar". Dejar los dos duplicaba el
        // aviso y el toast se iba solo justo cuando había algo que decidir.
        setResult({ kind: 'done', report })
      },
      onError: (msg, reason) => {
        const jobId = activeJobId
        setActiveJobId(null)

        // Fix C6. Un TTL vencido no es un final: la fila de la DB sigue en
        // `pending`/`running` y el barredor de jobs colgados la resuelve del
        // lado del servidor. Si estampáramos `error` acá, la tabla mostraría
        // un estado que la DB no tiene hasta el próximo refresh — y encima
        // ofrecería "Reintentar" sobre un job que quizás está por terminar
        // bien. Se avisa y se deja la fila como está.
        if (reason === 'timeout') {
          toast.info(msg)
          return
        }

        const failed = reports.find((x) => x.id === jobId)
        setReports((prev) =>
          prev.map((x) => (x.id === jobId ? { ...x, status: 'error', error: msg } : x)),
        )
        if (failed) {
          setResult({ kind: 'error', report: { ...failed, status: 'error', error: msg } })
        } else {
          // La fila no está en memoria (llegó de otra pestaña). No hay a qué
          // ofrecerle "Reintentar", así que el aviso va por toast.
          toast.error(msg)
        }
      },
    },
    {
      table: 'reports',
      select: POLL_SELECT,
      // `draft_ready` is terminal for polling: a complete report stops here
      // until the user renders it (summary rows only ever reach `done`).
      isDone: (row) => row.status === 'done' || row.status === 'draft_ready',
      ttlMs: activeReport?.report_type === 'complete' ? COMPLETE_TTL_MS : undefined,
      getDone: (row) => row as unknown as Report,
      getError: (row) => (row.error as string | null) ?? null,
    },
  )

  // By `updated_at`, not `created_at`: the small report is upserted in place
  // (its `created_at` never moves), so with complete versions in the same list
  // a regenerated small report would otherwise lose to an older-created row.
  const latestByAccount = useMemo(() => {
    const map = new Map<string, Report>()
    for (const r of reports) {
      const cur = map.get(r.account_id)
      if (!cur || r.updated_at > cur.updated_at) map.set(r.account_id, r)
    }
    return map
  }, [reports])

  // El último reporte que de verdad se puede abrir, que no es lo mismo que el
  // último reporte. `latestByAccount` ignora el estado, así que en cuanto se
  // encola uno nuevo pasa a ser la fila `pending` y el link al anterior
  // desaparece de la tabla — justo mientras el usuario espera el reemplazo.
  //
  // El filtro por `report_url` no es defensivo de más: una fila puede quedar en
  // `done` con la URL en null (pasó con DECOPOINT), y ahí el botón abriría un
  // link vacío, que es peor que no ofrecer el botón.
  const lastDoneByAccount = useMemo(() => {
    const map = new Map<string, Report>()
    for (const r of reports) {
      if (r.status !== 'done' || !r.report_url) continue
      const cur = map.get(r.account_id)
      if (!cur || r.created_at > cur.created_at) map.set(r.account_id, r)
    }
    return map
  }, [reports])

  // Complete versions: the newest draft to edit, and the newest finished render
  // (with the version it belongs to) to view or send.
  const completeByAccount = useMemo(() => {
    const drafts = new Map<string, Report>()
    const renders = new Map<string, NonNullable<AccountRow['latestDoneRender']>>()
    for (const r of reports) {
      if (r.report_type !== 'complete') continue
      if (r.status === 'draft_ready') {
        const cur = drafts.get(r.account_id)
        if (!cur || r.created_at > cur.created_at) drafts.set(r.account_id, r)
      }
      const render = doneRenders(r)[0]
      if (!render) continue
      const cur = renders.get(r.account_id)
      if (!cur || render.created_at > cur.render.created_at) renders.set(r.account_id, { report: r, render })
    }
    return { drafts, renders }
  }, [reports])

  const rows: AccountRow[] = useMemo(() => {
    const q = norm(search)
    return platformAccounts
      .map((account) => ({
        account,
        latest: latestByAccount.get(account.id) ?? null,
        lastDone: lastDoneByAccount.get(account.id) ?? null,
        latestComplete: completeByAccount.drafts.get(account.id) ?? null,
        latestDoneRender: completeByAccount.renders.get(account.id) ?? null,
      }))
      .filter(({ account, latest }) => {
        if (q && !norm(account.name).includes(q)) return false
        if (filter === 'todas') return true
        if (filter === 'done') return latest?.status === 'done' || latest?.status === 'draft_ready'
        if (filter === 'error') return latest?.status === 'error'
        if (filter === 'proceso') return latest?.status === 'pending' || latest?.status === 'running'
        return true
      })
  }, [platformAccounts, latestByAccount, lastDoneByAccount, completeByAccount, search, filter])

  // One folder per client. The name comes from the client record (loaded with
  // the recipients) and falls back to the account's legacy `client_name`.
  // Accounts without a client close the list under "Sin cliente".
  const groups: ReportClientGroup[] = useMemo(() => {
    const byClient = new Map<string, ReportClientGroup>()
    const noClient: ReportClientGroup = { key: '', name: NO_CLIENT_LABEL, rows: [] }
    for (const row of rows) {
      const clientId = row.account.client_id
      if (!clientId) {
        noClient.rows.push(row)
        continue
      }
      let group = byClient.get(clientId)
      if (!group) {
        group = {
          key: clientId,
          name: recipients[clientId]?.name ?? row.account.client_name ?? 'Cliente sin nombre',
          rows: [],
        }
        byClient.set(clientId, group)
      }
      group.rows.push(row)
    }
    const sorted = [...byClient.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    return noClient.rows.length > 0 ? [...sorted, noClient] : sorted
  }, [rows, recipients])

  // Un solo job a la vez en toda la sección: el bloqueo real vive en la DB, así
  // que mientras uno corre no hay ningún trigger de generar/reintentar que
  // tenga sentido. El blocker tapa la pantalla, pero eso solo detiene al mouse
  // — `disabled` es lo que también detiene al teclado.
  const busy = activeJobId !== null

  async function handleGenerate(
    accountId: string,
    year: number,
    month: number,
    reportType: ReportType = 'summary',
    confirmRegenerate = false,
  ) {
    if (activeJobId) {
      toast.info('Esperá a que termine el reporte en curso')
      return
    }
    const account = accounts.find((a) => a.id === accountId)

    let res: Response
    try {
      res = await fetch('/api/reportes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, year, month, reportType, confirmRegenerate }),
      })
    } catch {
      toast.error('No se pudo conectar con el servidor')
      return
    }

    const data = await res.json().catch(() => ({}))
    if (res.status === 409 && data.code === 'complete_exists') {
      // The server found a draft for this period: ask before creating a new version.
      setRegenerate({ accountId, year, month, latestVersion: data.latestVersion })
      return
    }
    if (!res.ok) {
      toast.error(data.error ?? 'No se pudo generar el reporte')
      return
    }

    upsertLocal({
      id: data.jobId,
      account_id: accountId,
      account_name: account?.name ?? accountId,
      period_year: year,
      period_month: month,
      report_type: reportType,
      version: data.version ?? 1,
      status: 'pending',
      report_url: null,
      error: null,
      manifest: null,
      requested_by: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    setActiveJobId(data.jobId)
  }

  // Generar from the sheet (also what the row's Generar opens). A Google account
  // without a primary conversion asks first, for the basic and the complete
  // report alike; retries and Meta go straight on.
  function requestGenerate(accountId: string, year: number, month: number, reportType: ReportType) {
    const account = accounts.find((a) => a.id === accountId)
    const needsPrimary =
      account?.platform === 'google' &&
      !account.hasPrimaryConversion &&
      !savedPrimaryIds.has(accountId)
    if (needsPrimary && !activeJobId) {
      setPendingConversion({ accountId, year, month, reportType })
      return
    }
    handleGenerate(accountId, year, month, reportType)
  }

  // Everything the send modal shows, derived from the loaded history. Null when
  // the account has nothing sendable (e.g. state changed under an open menu).
  const sendTarget = useMemo(() => {
    if (!sendAccountId) return null
    const account = accounts.find((a) => a.id === sendAccountId)
    const done = completeByAccount.renders.get(sendAccountId)
    if (!account || !done) return null
    const client = account.client_id ? recipients[account.client_id] : undefined
    return {
      clientName: client?.name ?? account.name,
      to: client?.reportEmail ?? null,
      cc: client?.ccEmails ?? [],
      ...buildSendContext(reports, sendAccountId, {
        year: done.report.period_year,
        month: done.report.period_month,
      }),
    }
  }, [sendAccountId, accounts, completeByAccount, recipients, reports])

  function handleSend(accountId: string) {
    // Without the recipients the modal would wrongly say the client has no mail.
    if (recipientsError) {
      toast.error('No se pudieron cargar los destinatarios. Recargá la página.')
      return
    }
    setSendAccountId(accountId)
  }

  // Records a finished delivery on its render so the resend warning and file
  // suffix are right without reloading.
  function markSent(renderId: string, deliveryId: string) {
    setReports((prev) =>
      prev.map((r) =>
        r.report_renders?.some((rn) => rn.id === renderId)
          ? {
              ...r,
              report_renders: r.report_renders.map((rn) =>
                rn.id === renderId
                  ? {
                      ...rn,
                      report_deliveries: [...(rn.report_deliveries ?? []), { id: deliveryId, status: 'sent' as const }],
                    }
                  : rn,
              ),
            }
          : r,
      ),
    )
  }

  function openSheet(accountId: string | null) {
    setPreselect(accountId)
    setSheetOpen(true)
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={reducedMotion ? undefined : containerVariants}
      className="flex flex-col gap-5"
    >
      <ReportesTopbar
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
        platform={platform}
        platformCounts={platformCounts}
        onPlatformChange={changePlatform}
        total={rows.length}
      />

      <motion.div variants={reducedMotion ? undefined : cardVariants}>
        <ReportHistory
          groups={groups}
          busy={busy}
          onNew={() => openSheet(null)}
          onGenerateFor={(id) => openSheet(id)}
          onRetry={(r) => handleGenerate(r.account_id, r.period_year, r.period_month, r.report_type)}
          onSend={handleSend}
        />
      </motion.div>

      {sheetOpen && (
        <ReportSheet
          accounts={platformAccounts}
          defaultAccountId={preselect}
          onGenerate={requestGenerate}
          onClose={() => setSheetOpen(false)}
        />
      )}

      {activeReport && (
        <GenerationBlocker
          accountName={activeReport.account_name}
          periodLabel={periodLabel(activeReport.period_year, activeReport.period_month)}
        />
      )}

      {regenerate && (
        <RegenerateConfirmModal
          accountName={accounts.find((a) => a.id === regenerate.accountId)?.name ?? regenerate.accountId}
          periodLabel={periodLabel(regenerate.year, regenerate.month)}
          latestVersion={regenerate.latestVersion}
          onConfirm={() => {
            setRegenerate(null)
            handleGenerate(regenerate.accountId, regenerate.year, regenerate.month, 'complete', true)
          }}
          onCancel={() => setRegenerate(null)}
        />
      )}

      {pendingConversion && (
        <MissingPrimaryConversionModal
          accountId={pendingConversion.accountId}
          accountName={accounts.find((a) => a.id === pendingConversion.accountId)?.name ?? pendingConversion.accountId}
          onTrafficOnly={() => {
            setPendingConversion(null)
            handleGenerate(pendingConversion.accountId, pendingConversion.year, pendingConversion.month, pendingConversion.reportType)
          }}
          onSavedAndGenerate={() => {
            const { accountId, year, month, reportType } = pendingConversion
            setSavedPrimaryIds((prev) => new Set(prev).add(accountId))
            setPendingConversion(null)
            handleGenerate(accountId, year, month, reportType)
          }}
          onCancel={() => setPendingConversion(null)}
        />
      )}

      {sendTarget && (
        <SendReportDialog
          {...sendTarget}
          onSent={markSent}
          onClose={() => setSendAccountId(null)}
        />
      )}

      {result && (
        <GenerationResultModal
          kind={result.kind}
          accountName={result.report.account_name}
          periodLabel={periodLabel(result.report.period_year, result.report.period_month)}
          reportUrl={result.report.report_url}
          message={result.report.error}
          draft={result.report.status === 'draft_ready'}
          editHref={`/dashboard/reportes/${result.report.id}`}
          onRetry={() => {
            // El modal se cierra primero: si no, el blocker del job nuevo
            // aparecería debajo de un diálogo que habla del job anterior.
            setResult(null)
            handleGenerate(
              result.report.account_id,
              result.report.period_year,
              result.report.period_month,
              result.report.report_type,
            )
          }}
          onClose={() => setResult(null)}
        />
      )}
    </motion.div>
  )
}
