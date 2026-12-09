// Which n8n webhook runs each report step, per ad platform. Meta keeps its
// original env vars; Google has its own workflows with the same body and the
// same secret header (see dispatch.ts). Platforms without a pipeline return
// null so callers can refuse them with a clear message.

export type ReportWebhookKind = 'summary' | 'drafts' | 'render'
export type ReportPlatform = 'meta' | 'google'

const ENV_NAMES: Record<ReportWebhookKind, Record<ReportPlatform, string>> = {
  summary: { meta: 'N8N_REPORTES_WEBHOOK_URL', google: 'N8N_REPORTES_GOOGLE_WEBHOOK_URL' },
  drafts: { meta: 'N8N_REPORTES_DRAFTS_WEBHOOK_URL', google: 'N8N_REPORTES_GOOGLE_DRAFTS_WEBHOOK_URL' },
  render: { meta: 'N8N_REPORTES_RENDER_WEBHOOK_URL', google: 'N8N_REPORTES_GOOGLE_RENDER_WEBHOOK_URL' },
}

export function isReportPlatform(platform: unknown): platform is ReportPlatform {
  return platform === 'meta' || platform === 'google'
}

// `url` is undefined when the env var is missing; `envName` is for the 503 message.
export function reportWebhook(kind: ReportWebhookKind, platform: ReportPlatform): { url: string | undefined; envName: string } {
  const envName = ENV_NAMES[kind][platform]
  return { url: process.env[envName], envName }
}
