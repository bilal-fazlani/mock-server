import { Tag, type TagTone } from './ui/tag'

export function StatusPill({ value }: { value: unknown }) {
  const status = formatStatus(value)
  if (!status) return null
  return <Tag tone={status.tone}>{status.label}</Tag>
}

function formatMetadataValue(value: unknown): string | null {
  if (value === undefined || value === null) return null
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

type FormattedStatus = {
  label: string
  tone: TagTone
}

function formatStatus(value: unknown): FormattedStatus | null {
  const rawStatus = formatMetadataValue(value)
  if (!rawStatus) return null

  const statusCode = Number(rawStatus)
  if (!Number.isInteger(statusCode)) return { label: `HTTP ${rawStatus}`, tone: 'neutral' }

  const reasonPhrase = STATUS_REASONS[statusCode]
  return {
    label: reasonPhrase ? `HTTP ${statusCode} ${reasonPhrase}` : `HTTP ${statusCode}`,
    tone: statusTone(statusCode),
  }
}

function statusTone(statusCode: number): TagTone {
  if (statusCode >= 200 && statusCode <= 299) return 'ok'
  if (statusCode >= 300 && statusCode <= 399) return 'pick'
  if (statusCode >= 400 && statusCode <= 599) return 'alert'
  return 'neutral'
}

const STATUS_REASONS: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  206: 'Partial Content',
  301: 'Moved Permanently',
  302: 'Found',
  303: 'See Other',
  304: 'Not Modified',
  307: 'Temporary Redirect',
  308: 'Permanent Redirect',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  402: 'Payment Required',
  404: 'Not Found',
  405: 'Method Not Allowed',
  406: 'Not Acceptable',
  408: 'Request Timeout',
  409: 'Conflict',
  410: 'Gone',
  412: 'Precondition Failed',
  413: 'Content Too Large',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  501: 'Not Implemented',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
}
