'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowUpRight, Check, ChevronRight, Copy, Server, TriangleAlert, UserRound } from 'lucide-react'
import Link from 'next/link'
import { formatTimestamp } from '../../../lib/format'
import type { ValidationIssues, ValidationResult } from '../../../lib/logs/store'
import { systemOrigin } from '../system-origin'
import { profileWasMissing } from './profile-presence'
import type { LogSearchKey } from './search'
import type { LogBodyHtml, LogDetailResponse, LogEntryView, LogSummaryView } from './types'

const errorCodeClass =
  'rounded-full border border-[#d92d20] bg-[rgba(217,45,32,0.12)] px-2 py-px font-mono text-[0.72rem] font-[650] text-[#d92d20]'

const curlButtonClass =
  'inline-flex items-center gap-1.5 bg-card px-2.5 py-1 text-[0.78rem] text-secondary-foreground hover:border-muted-foreground hover:text-foreground'

export function logRowGridClass(showSystem: boolean, showProfile = true): string {
  const columns = [
    '14px',
    '92px',
    '44px',
    '52px',
    'minmax(0,2fr)',
    ...(showSystem ? ['minmax(0,0.8fr)'] : []),
    'minmax(0,1.7fr)',
    ...(showProfile ? ['minmax(0,1fr)'] : []),
    '64px',
  ]
  return `grid items-center gap-x-3 px-3 ${GRID_TEMPLATES[columns.join('_')]}`
}

// Tailwind only sees class names written out in full, so every combination is spelled here.
const GRID_TEMPLATES: Record<string, string> = {
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)_minmax(0,1fr)_64px':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)_minmax(0,1fr)_64px]',
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)_minmax(0,1fr)_64px':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)_minmax(0,1fr)_64px]',
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)_64px':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)_64px]',
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)_64px':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)_64px]',
}

export function LogTableHeader({
  showSystem,
  showProfile = true,
  zoneLabel,
}: {
  showSystem: boolean
  showProfile?: boolean
  zoneLabel: string
}) {
  const cell = 'text-[0.7rem] font-semibold uppercase tracking-[0.05em] text-muted-foreground'
  return (
    <div
      className={`${logRowGridClass(showSystem, showProfile)} border-b border-border bg-background/40 py-2`}
    >
      <span />
      <span className={cell} title={`Times in ${zoneLabel}`}>
        Time
      </span>
      <span className={cell}>Status</span>
      <span className={cell}>Method</span>
      <span className={cell}>Path</span>
      {showSystem && <span className={cell}>System</span>}
      <span className={cell}>Endpoint · outcome</span>
      {showProfile && <span className={cell}>Profile</span>}
      <span className={`${cell} text-right`}>Took</span>
    </div>
  )
}

/**
 * A date row above the first entry of each day in `timeZone`. Rows show only
 * the time of day, and the log spans midnight even at its 24-hour default.
 */
export function LogDayDivider({
  entry,
  previous,
  timeZone,
}: {
  entry: LogSummaryView
  previous: LogSummaryView | undefined
  timeZone?: string
}) {
  const day = formatTimestamp(new Date(entry.ts), timeZone).slice(0, 10)
  if (previous && formatTimestamp(new Date(previous.ts), timeZone).slice(0, 10) === day) return null
  return (
    <div className="sticky top-0 z-10 border-b border-border bg-background/95 px-3 py-1 font-mono text-[0.7rem] font-semibold tracking-[0.04em] text-muted-foreground backdrop-blur">
      {day}
    </div>
  )
}

const filterValueClass =
  'min-w-0 truncate rounded-sm border-0 bg-transparent p-0 text-left hover:underline hover:decoration-muted-foreground/60 hover:underline-offset-2'

export function LogRow({
  entry,
  systemLabels = {},
  systemPorts = {},
  scenarioLabels = {},
  endpointLabels = {},
  captureSelectorLabels = {},
  showSystem = false,
  showProfile = true,
  onFilter,
  defaultExpanded = false,
  initialDetail,
  initialBodyHtml,
  timeZone,
}: {
  entry: LogSummaryView
  systemLabels?: Record<string, string>
  /** Each system's port, by slug, so a copied cURL targets the port the request arrived on. */
  systemPorts?: Record<string, number>
  scenarioLabels?: Record<string, string>
  /** Keyed `system/endpoint`. */
  endpointLabels?: Record<string, string>
  captureSelectorLabels?: Record<string, string>
  showSystem?: boolean
  showProfile?: boolean
  /** Narrows the list to this row's value; omitted where the row isn't part of a filterable list. */
  onFilter?: (key: LogSearchKey, value: string) => void
  defaultExpanded?: boolean
  initialDetail?: LogEntryView
  initialBodyHtml?: LogBodyHtml
  /** Browser zone to render `ts` in. Omitted on the server render, which uses UTC. */
  timeZone?: string
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [copied, setCopied] = useState(false)
  const [detail, setDetail] = useState<LogEntryView | null>(initialDetail ?? null)
  const [bodyHtml, setBodyHtml] = useState<LogBodyHtml>(initialBodyHtml ?? {})
  const [detailError, setDetailError] = useState(false)

  // Fetch the full entry (payloads) the first time the row opens.
  useEffect(() => {
    if (!expanded || detail || detailError) return
    let cancelled = false
    fetch(`/api/logs/${encodeURIComponent(entry.logId)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('not_found'))))
      .then((data: LogDetailResponse) => {
        if (cancelled) return
        setDetail(data.entry)
        setBodyHtml(data.bodyHtml ?? {})
      })
      .catch(() => {
        if (!cancelled) setDetailError(true)
      })
    return () => {
      cancelled = true
    }
  }, [expanded, detail, detailError, entry.logId])

  const isError = entry.outcome === 'error'
  const profileMissing = profileWasMissing(entry)
  const at = new Date(entry.ts)
  const time = formatTimestamp(at, timeZone).slice(11)
  // The UTC value stays reachable on hover so a row can be matched against the
  // JSON console logs, which emit `@timestamp` in UTC.
  const timeTitle = `${formatTimestamp(at)} UTC`
  const systemLabel = entry.system ? (systemLabels[entry.system] ?? entry.system) : undefined
  const scenarioLabel = (scenario: string) =>
    entry.system && entry.endpoint
      ? (scenarioLabels[scenarioLabelKey(entry.system, entry.endpoint, scenario)] ?? scenario)
      : scenario
  const endpointLabel = entry.endpoint
    ? (endpointLabels[`${entry.system}/${entry.endpoint}`] ?? entry.endpoint)
    : undefined
  const status = entry.response?.status

  const filterButton = (
    key: LogSearchKey,
    value: string,
    children: ReactNode,
    className = '',
    title?: string,
  ) =>
    onFilter ? (
      <button
        type="button"
        className={`${filterValueClass} ${className}`}
        title={title ?? `Show only ${key}:${value}`}
        onClick={(e) => {
          e.stopPropagation()
          onFilter(key, value)
        }}
      >
        {children}
      </button>
    ) : (
      <span className={`min-w-0 truncate ${className}`} title={title}>
        {children}
      </span>
    )

  return (
    <article
      className={`group border-b border-border last:border-b-0 ${isError ? 'shadow-[inset_3px_0_0_#d92d20]' : ''} ${expanded ? 'bg-background/40' : ''}`}
    >
      <div
        role="button"
        tabIndex={0}
        className={`${logRowGridClass(showSystem, showProfile)} cursor-pointer py-[7px] text-[0.84rem] hover:bg-[var(--accent-tint)] focus-visible:bg-[var(--accent-tint)] focus-visible:outline-none`}
        onClick={() => setExpanded(!expanded)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setExpanded(!expanded)
          }
        }}
        aria-expanded={expanded}
      >
        <ChevronRight
          className={`size-3.5 text-muted-foreground transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`}
          aria-hidden="true"
        />
        <span className="font-mono text-[0.75rem] text-muted-foreground tabular-nums" title={timeTitle}>
          {time}
        </span>
        {entry.kind === 'admin' ? (
          <>
            <span className="font-mono text-[0.78rem] text-muted-foreground">—</span>
            {filterButton(
              'is',
              'admin',
              'ADMIN',
              'font-mono text-[0.72rem] font-semibold text-[var(--accent-strong)]',
            )}
            <span className="min-w-0 truncate text-secondary-foreground">
              {entry.trace.adminAction?.replaceAll('_', ' ')}
            </span>
            {showSystem && <span />}
            <span className="min-w-0 truncate font-mono text-[0.78rem] text-muted-foreground">
              {entry.trace.adminEndpoint}
            </span>
          </>
        ) : (
          <>
            {status !== undefined ? (
              filterButton(
                'status',
                String(status),
                status,
                `font-mono text-[0.8rem] font-bold tabular-nums ${statusTextClass(status)}`,
              )
            ) : (
              <span className="font-mono text-[0.78rem] text-muted-foreground">—</span>
            )}
            {entry.method ? (
              filterButton(
                'method',
                entry.method,
                entry.method,
                'font-mono text-[0.72rem] font-semibold text-muted-foreground',
              )
            ) : (
              <span />
            )}
            <code
              className="min-w-0 truncate bg-transparent p-0 font-mono text-[0.8rem] text-foreground"
              title={`${entry.path ?? ''}${entry.query ?? ''}`}
            >
              {entry.path}
              <span className="text-muted-foreground">{entry.query}</span>
            </code>
            {showSystem &&
              (entry.system && systemLabel ? (
                filterButton('system', entry.system, systemLabel, 'text-[0.8rem] text-muted-foreground')
              ) : (
                <span />
              ))}
            <span className="flex min-w-0 items-center gap-1.5">
              {entry.endpoint &&
                endpointLabel &&
                filterButton(
                  'endpoint',
                  entry.endpoint,
                  endpointLabel,
                  'flex-none max-w-[55%] text-muted-foreground',
                )}
              {entry.endpoint && (entry.error || entry.trace.scenario) && (
                <span className="flex-none text-muted-foreground/60" aria-hidden="true">
                  ·
                </span>
              )}
              {entry.error ? (
                <span className="min-w-0 truncate text-[#d92d20]" title={entry.error.code}>
                  {entry.error.code.replaceAll('_', ' ')}
                </span>
              ) : entry.trace.scenario ? (
                <span className="min-w-0 truncate text-foreground">
                  {entry.trace.resolver
                    ? `${entry.trace.resolver.slug} → ${scenarioLabel(entry.trace.scenario)}`
                    : entry.trace.scenario === 'real'
                      ? 'passthrough'
                      : scenarioLabel(entry.trace.scenario)}
                </span>
              ) : null}
              {validationAlerts(entry.trace.validation).map((alert) => (
                <ValidationAlertBadge key={alert.side} alert={alert} />
              ))}
            </span>
          </>
        )}
        {showProfile && (
          <span className="flex min-w-0 items-center gap-1">
            {entry.profileId &&
              filterButton(
                'profile',
                entry.profileId,
                entry.profileId,
                `font-mono text-[0.78rem] ${profileMissing ? 'text-muted-foreground line-through decoration-muted-foreground/60' : 'text-secondary-foreground'}`,
                profileMissing
                  ? `No profile "${entry.profileId}" exists — handled by the unmocked-user policy. Click to show only its requests.`
                  : undefined,
              )}
            {entry.profileId && !profileMissing && (
              <Link
                href={`/profiles/${encodeURIComponent(entry.profileId)}`}
                className="flex-none text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100"
                title={`Open profile ${entry.profileId}`}
                aria-label={`Open profile ${entry.profileId}`}
                onClick={(e) => e.stopPropagation()}
              >
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </span>
        )}
        <span className="text-right font-mono text-[0.75rem] text-muted-foreground tabular-nums">
          {entry.durationMs !== undefined ? `${entry.durationMs} ms` : ''}
        </span>
      </div>
      {expanded &&
        (detail ? (
          <LogDetail
            entry={detail}
            bodyHtml={bodyHtml}
            copied={copied}
            setCopied={setCopied}
            captureSelectorLabels={captureSelectorLabels}
            port={entry.system ? systemPorts[entry.system] : undefined}
          />
        ) : (
          <div className="px-3.5 py-2.5 text-xs text-muted-foreground">
            {detailError ? 'Entry no longer available.' : 'Loading…'}
          </div>
        ))}
    </article>
  )
}

function statusTextClass(status: number): string {
  if (status >= 400) return 'text-[#d92d20]'
  if (status >= 300) return 'text-[var(--warning-text)]'
  return 'text-[var(--success)]'
}

function LogDetail({
  entry,
  bodyHtml = {},
  copied,
  setCopied,
  captureSelectorLabels,
  port,
}: {
  entry: LogEntryView
  bodyHtml?: LogBodyHtml
  copied: boolean
  setCopied: (v: boolean) => void
  captureSelectorLabels: Record<string, string>
  port: number | undefined
}) {
  const trace = entry.trace
  const sourceView = trace.scenarioSource ? scenarioSourceView(trace.scenarioSource) : null
  const timing = timingView(entry)
  const metaTiming = entry.response ? null : timing
  const captureSelector = (namespace: string) =>
    entry.system && entry.endpoint
      ? captureSelectorLabels[captureSelectorLabelKey(entry.system, entry.endpoint, namespace)]
      : undefined
  const hasTraceFlow = entry.kind === 'request' && !!entry.error
  const hasTraceMeta =
    trace.upstream ||
    trace.profileResolution ||
    sourceView ||
    trace.resolver ||
    metaTiming ||
    trace.captures?.length ||
    trace.validation
  return (
    <div className="flex flex-col gap-3 border-t border-border bg-background pb-3.5 pl-9 pr-3.5 pt-3">
      {hasTraceFlow && (
        <div className="flex flex-col gap-1.5">
          {entry.error && (
            <span className="inline-flex flex-wrap items-center gap-2 text-[0.85rem]">
              <span className={errorCodeClass}>{entry.error.code}</span>
              <span className="text-secondary-foreground [overflow-wrap:anywhere]">{entry.error.message}</span>
            </span>
          )}
        </div>
      )}

      {hasTraceMeta && (
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.8rem]">
          {trace.upstream && (
            <>
              <dt className={traceMetaDtClass}>upstream</dt>
              <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1.5">
                <SegGroup className="min-w-0 bg-card">
                  <SegIcon className="bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent-strong)]">
                    <Server className="size-[13px] flex-none stroke-[2.4]" aria-hidden="true" />
                  </SegIcon>
                  <Seg className="bg-card text-foreground">{upstreamBaseUrl(trace.upstream.url)}</Seg>
                </SegGroup>
              </dd>
            </>
          )}
          {trace.profileResolution && (
            <>
              {/* The source info beside the pills can make the row taller than they are. */}
              <dt className={`flex min-h-7 items-center self-start ${traceMetaDtTextClass}`}>profile id</dt>
              <dd
                className={
                  sourceView
                    ? 'm-0 flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2'
                    : 'm-0 flex min-w-0 flex-wrap items-center gap-1.5'
                }
              >
                <ProfileResolutionValue
                  resolution={trace.profileResolution}
                  profileId={entry.profileId}
                  missing={profileWasMissing(entry)}
                />
                {sourceView && <SourceInfo view={sourceView} sequence={trace.sequence} align="end" />}
              </dd>
            </>
          )}
          {sourceView && !trace.profileResolution && (
            <>
              <dt className="hidden" aria-hidden="true" />
              <dd className="m-0 col-span-full flex min-w-0 flex-wrap items-center justify-end gap-1.5">
                <SourceInfo view={sourceView} sequence={trace.sequence} align="end" />
              </dd>
            </>
          )}
          {trace.resolver && (
            <>
              <dt className={traceMetaDtClass}>resolver</dt>
              <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-secondary-foreground [overflow-wrap:anywhere]">
                  {trace.resolver.slug} → {trace.resolver.returned}
                </span>
              </dd>
            </>
          )}
          {metaTiming && (
            <>
              <dt className={traceMetaDtClass}>{metaTiming.label}</dt>
              <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="text-secondary-foreground [overflow-wrap:anywhere]">{metaTiming.value}</span>
              </dd>
            </>
          )}
          {trace.captures && trace.captures.length > 0 && (
            <>
              <dt className={traceMetaDtClass}>captured</dt>
              <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1.5">
                {trace.captures.map((c) => (
                  <CapturedKeyPill
                    key={`${c.namespace}:${c.key}`}
                    namespace={c.namespace}
                    value={c.key}
                    selector={captureSelector(c.namespace)}
                  />
                ))}
              </dd>
            </>
          )}
          {trace.validation && (
            <>
              <dt className={`${traceMetaDtClass} self-start pt-1`}>validation</dt>
              <dd className="m-0 flex min-w-0 flex-col gap-2">
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {VALIDATION_SIDES.map((side) => {
                    const result = trace.validation?.[side]
                    return result ? (
                      <code key={side} className={validationPillClass(result)}>
                        {side}: {result}
                      </code>
                    ) : null
                  })}
                </span>
                {VALIDATION_SIDES.map((side) => {
                  const issues = trace.validation?.issues?.[side]
                  return issues ? (
                    <ValidationIssueList
                      key={side}
                      side={side}
                      issues={issues}
                      // Only worth labelling each line when both sides failed.
                      showSide={bothSidesHaveIssues(trace.validation)}
                    />
                  ) : null
                })}
              </dd>
            </>
          )}
        </dl>
      )}

      {entry.request && (
        <PayloadBlock label="Request" payload={entry.request} html={bodyHtml.request} />
      )}
      {entry.response && (
        <PayloadBlock
          label="Response"
          payload={entry.response}
          meta={timing?.value}
          html={bodyHtml.response}
        />
      )}

      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <code className="font-mono text-[0.72rem] text-muted-foreground">{entry.logId}</code>
          {entry.traceId && (
            <code
              className="font-mono text-[0.72rem] text-muted-foreground [overflow-wrap:anywhere]"
              title="Trace ID from the caller's traceparent / x-request-id header"
            >
              trace {entry.traceId}
            </code>
          )}
        </div>
        {entry.kind === 'request' && (
          <button
            type="button"
            className={curlButtonClass}
            onClick={() => {
              void navigator.clipboard.writeText(buildCurl(entry, port)).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              })
            }}
          >
            {copied ? <Check className="size-[13px]" aria-hidden="true" /> : <Copy className="size-[13px]" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy as cURL'}
          </button>
        )}
      </div>
    </div>
  )
}

const traceMetaDtTextClass = 'text-[0.68rem] font-bold uppercase tracking-[0.06em] text-muted-foreground'
const traceMetaDtClass = `self-center ${traceMetaDtTextClass}`

function SourceInfo({
  view,
  sequence,
  align = 'start',
}: {
  view: { label: string; tooltip: string }
  sequence?: NonNullable<LogEntryView['trace']['sequence']>
  align?: 'start' | 'end'
}) {
  return (
    <span
      className={`inline-flex min-w-0 flex-col gap-0.5 text-secondary-foreground ${
        align === 'end' ? 'ml-auto max-w-[min(440px,100%)] items-end text-right' : 'items-start'
      }`}
    >
      <span className="text-[0.8rem] font-bold text-secondary-foreground">{view.label}</span>
      <span className="text-[0.75rem] font-medium leading-[1.35] text-muted-foreground">
        {view.tooltip}
        {sequence && ` Step ${sequence.step}/${sequence.of} · call ${sequence.served}.`}
      </span>
    </span>
  )
}

function CapturedKeyPill({
  namespace,
  value,
  selector,
}: {
  namespace: string
  value: string
  selector?: string
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-[0.85rem]">
      <SegGroup title={selector}>
        <Seg className="bg-[var(--warning-bg)] text-[var(--warning-text)]">{namespace}</Seg>
        <Seg className="bg-card text-foreground">{value}</Seg>
      </SegGroup>
    </span>
  )
}

type ValidationTrace = LogEntryView['trace']['validation']

type ValidationSide = 'request' | 'response'

const VALIDATION_SIDES: ValidationSide[] = ['request', 'response']

interface ValidationAlert {
  side: ValidationSide
  result: 'failed' | 'drift_warning'
  issues?: ValidationIssues
}

/**
 * The sides worth flagging on a collapsed row: a check that ran and found
 * something. `ok` and unchecked stay silent — a row that says nothing about
 * validation is a row with nothing to say.
 */
function validationAlerts(validation: ValidationTrace): ValidationAlert[] {
  return VALIDATION_SIDES.flatMap((side) => {
    const result = validation?.[side]
    if (result !== 'failed' && result !== 'drift_warning') return []
    return [{ side, result, issues: validation?.issues?.[side] }]
  })
}

function bothSidesHaveIssues(validation: ValidationTrace): boolean {
  return !!validation?.issues?.request && !!validation?.issues?.response
}

function ValidationAlertBadge({ alert }: { alert: ValidationAlert }) {
  const subject = alert.side === 'request' ? 'Request' : 'Response'
  const verb =
    alert.result === 'failed'
      ? 'does not match the endpoint schema'
      : 'drifted from the endpoint schema — warning only, the request was not blocked'
  const total = alert.issues?.total
  const count = total ? ` — ${total} issue${total === 1 ? '' : 's'}` : ''
  return (
    <span className={validationBadgeClass(alert.result)} title={`${subject} ${verb}${count}`}>
      <TriangleAlert className="size-3 flex-none stroke-[2.4]" aria-hidden="true" />
      {alert.side === 'request' ? 'req' : 'res'} {alert.result === 'failed' ? 'failed' : 'drift'}
    </span>
  )
}

function ValidationIssueList({
  side,
  issues,
  showSide,
}: {
  side: ValidationSide
  issues: ValidationIssues
  showSide: boolean
}) {
  const list = issues.list ?? []
  const hidden = issues.total - list.length
  return (
    <ul className="m-0 flex min-w-0 list-none flex-col gap-1 p-0">
      {list.map((issue, i) => (
        <li
          key={`${side}:${issue.path}:${issue.message}:${i}`}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          {showSide && (
            <span className="text-[0.68rem] font-bold uppercase tracking-[0.06em] text-muted-foreground">
              {side}
            </span>
          )}
          <IssuePathPill path={issue.path} />
          <span className="min-w-0 text-[0.8rem] text-secondary-foreground [overflow-wrap:anywhere]">
            {issue.message}
          </span>
        </li>
      ))}
      {hidden > 0 && (
        <li className="text-[0.75rem] text-muted-foreground">
          +{hidden} more {hidden === 1 ? 'issue' : 'issues'}
        </li>
      )}
    </ul>
  )
}

/**
 * An issue path is either a body JSON pointer (`/amount`) or a parameter path
 * prefixed with its location (`query/limit`). The two can never collide — a
 * pointer always leads with `/` — so the prefix is split out into its own
 * segment, matching how selectors read elsewhere in the UI.
 */
function IssuePathPill({ path }: { path: string }) {
  const param = /^(path|query|header)\/(.+)$/.exec(path)
  if (!param) {
    return (
      <code className="inline-flex min-h-[26px] items-center rounded-full border border-border bg-card px-2.5 py-[3px] font-mono text-[0.78rem] font-bold text-foreground [overflow-wrap:anywhere]">
        {path}
      </code>
    )
  }
  return (
    <SegGroup className="bg-card">
      <Seg className="bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent-strong)]">{param[1]}</Seg>
      <Seg className="bg-card text-foreground">{param[2]}</Seg>
    </SegGroup>
  )
}

function ProfileResolutionValue({
  resolution,
  profileId,
  missing = false,
}: {
  resolution: NonNullable<LogEntryView['trace']['profileResolution']>
  profileId?: string
  /** The resolved ID matched no stored profile, so it names nothing. */
  missing?: boolean
}) {
  // The selector resolved fine; it is the profile it points at that is absent.
  // Marking the final segment (rather than the whole chain) keeps that distinction.
  const resolvedClass = missing
    ? 'bg-[var(--warning-bg)] text-[var(--warning-text)]'
    : 'bg-card text-foreground'
  const iconClass = missing
    ? 'bg-[var(--warning-bg)] text-[var(--warning-text)]'
    : 'bg-[rgba(96,165,250,0.14)] text-[#93c5fd]'
  const missingTitle = missing ? `No profile "${profileId ?? resolution.value}" exists` : undefined

  if (resolution.via === 'direct') {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 text-[0.85rem]">
        <SegGroup
          className="min-w-0"
          title={missingTitle ? `${resolution.selector}\n${missingTitle}` : resolution.selector}
        >
          <SegIcon className={iconClass}>
            <UserRound className="size-[13px] flex-none stroke-[2.4]" aria-hidden="true" />
          </SegIcon>
          <Seg className={resolvedClass}>{profileId ?? resolution.value}</Seg>
        </SegGroup>
      </span>
    )
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-[0.85rem]">
      <SegGroup title={resolution.selector}>
        <Seg className="bg-[var(--warning-bg)] text-[var(--warning-text)]">{resolution.via.namespace}</Seg>
        <Seg className="bg-card text-foreground">{resolution.value}</Seg>
      </SegGroup>
      <span className="font-[750] text-muted-foreground" aria-hidden="true">
        →
      </span>
      <span
        title={missingTitle}
        className={
          missing
            ? 'inline-flex min-h-[26px] items-center gap-1.5 rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-[3px] font-mono text-[0.78rem] font-bold text-[var(--warning-text)] [overflow-wrap:anywhere]'
            : 'inline-flex min-h-[26px] items-center gap-1.5 rounded-full border border-[rgba(96,165,250,0.4)] bg-[rgba(96,165,250,0.14)] px-2.5 py-[3px] font-mono text-[0.78rem] font-bold text-[#93c5fd] [overflow-wrap:anywhere]'
        }
      >
        <UserRound className="size-3 flex-none stroke-[2.4]" aria-hidden="true" />
        {profileId ?? resolution.value}
      </span>
    </span>
  )
}

function SegGroup({
  children,
  className = '',
  title,
}: {
  children: ReactNode
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={`inline-flex max-w-full items-center overflow-hidden rounded-full border border-border ${className}`}
    >
      {children}
    </span>
  )
}

function Seg({ children, className }: { children: ReactNode; className: string }) {
  return (
    <code
      className={`inline-flex min-w-0 min-h-[26px] items-center border-r border-border px-2.5 py-[3px] font-mono text-[0.78rem] font-bold last:border-r-0 [overflow-wrap:anywhere] ${className}`}
    >
      {children}
    </code>
  )
}

function SegIcon({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span
      className={`inline-flex min-h-[26px] min-w-0 items-center border-r border-border px-2 py-[3px] last:border-r-0 ${className}`}
    >
      {children}
    </span>
  )
}

function PayloadBlock({
  label,
  payload,
  meta,
  html,
}: {
  label: string
  payload: { body: unknown; truncated: boolean; status?: number }
  meta?: string
  /** Shiki markup from the detail route; absent until it arrives, or for string bodies. */
  html?: string
}) {
  if (payload.body === null || payload.body === undefined) return null
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="inline-flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.06em] text-muted-foreground">
        {label}
        {meta && (
          <span className="font-mono text-[0.72rem] font-[650] normal-case tracking-normal text-secondary-foreground">
            {meta}
          </span>
        )}
        {payload.truncated && (
          <span className="rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-[7px] py-px text-[0.68rem] normal-case tracking-normal text-[var(--warning-text)]">
            truncated
          </span>
        )}
      </span>
      {html ? (
        <div
          className="code-scroll overflow-x-auto rounded-sm border border-border text-[0.76rem] leading-[1.5] [&_pre]:m-0 [&_pre]:inline-block [&_pre]:min-w-full [&_pre]:px-3 [&_pre]:py-2.5"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="m-0 overflow-x-auto rounded-sm border border-border bg-card px-3 py-2.5 font-mono text-[0.76rem] leading-[1.5]">
          {typeof payload.body === 'string' ? payload.body : JSON.stringify(payload.body, null, 2)}
        </pre>
      )}
    </div>
  )
}

function buildCurl(entry: LogEntryView, port: number | undefined): string {
  const parts = [`curl -X ${entry.method ?? 'GET'} '${systemOrigin(port)}${entry.path}${entry.query ?? ''}'`]
  const contentType = entry.request?.headers['content-type']
  if (contentType) parts.push(`-H 'content-type: ${contentType}'`)
  if (entry.request?.body != null) {
    const body =
      typeof entry.request.body === 'string'
        ? entry.request.body
        : JSON.stringify(entry.request.body)
    parts.push(`-d '${body.replaceAll("'", "'\\''")}'`)
  }
  return parts.join(' \\\n  ')
}

// Validation shares the status tone convention below: a hard failure reads as
// an error, a drift warning as a warning, a clean check as a success.
const failedToneClass = 'border-[#d92d20] bg-[rgba(217,45,32,0.12)] text-[#d92d20]'
const driftToneClass =
  'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-text)]'

function validationBadgeClass(result: 'failed' | 'drift_warning'): string {
  const base =
    'inline-flex items-center gap-1 rounded-full border px-[7px] py-px font-mono text-[0.72rem] font-[650]'
  return `${base} ${result === 'failed' ? failedToneClass : driftToneClass}`
}

function validationPillClass(result: ValidationResult): string {
  const base =
    'inline-flex min-h-[26px] items-center rounded-full border px-2.5 py-[3px] text-[0.75rem] font-[650] [overflow-wrap:anywhere]'
  if (result === 'failed') return `${base} ${failedToneClass}`
  if (result === 'drift_warning') return `${base} ${driftToneClass}`
  return `${base} border-[rgba(var(--success-rgb),0.45)] bg-[var(--success-tint)] text-[var(--success)]`
}

function scenarioLabelKey(system: string, endpoint: string, scenario: string): string {
  return `${system}/${endpoint}/${scenario}`
}

function captureSelectorLabelKey(system: string, endpoint: string, namespace: string): string {
  return `${system}/${endpoint}/${namespace}`
}

function upstreamBaseUrl(url: string): string {
  try {
    return new URL(url).origin
  } catch {
    return url
  }
}

type ScenarioSource = NonNullable<LogEntryView['trace']['scenarioSource']>

const scenarioSourceViews: Record<ScenarioSource, { label: string; tooltip: string }> = {
  pin: {
    label: 'Profile pick',
    tooltip: 'This profile explicitly selects this scenario for the endpoint.',
  },
  sequence: {
    label: 'Sequence',
    tooltip: 'This profile uses a scenario sequence; this request served the shown step.',
  },
  implicit: {
    label: 'Default fallback',
    tooltip: 'No choice was set, so the runtime used the implicit scenario.',
  },
  global: {
    label: 'Global mock',
    tooltip: 'A global mock setting selected this scenario for the endpoint.',
  },
  unmocked_policy: {
    label: 'Unmocked user policy',
    tooltip: 'The profile was not found, so UNMOCKED_USERS chose this scenario.',
  },
  unmatched_policy: {
    label: 'Unmatched endpoint policy',
    tooltip: 'No endpoint matched, so UNMATCHED_ENDPOINTS forwarded the request to the real system.',
  },
}

function scenarioSourceView(source: ScenarioSource): { label: string; tooltip: string } {
  return scenarioSourceViews[source]
}

function timingView(entry: LogEntryView): { label: 'duration' | 'timing'; value: string } | null {
  if (entry.durationMs === undefined) return null
  if (entry.trace.upstream) {
    return {
      label: 'timing',
      value: `total ${entry.durationMs} ms · upstream ${entry.trace.upstream.durationMs} ms`,
    }
  }
  return { label: 'duration', value: `${entry.durationMs} ms` }
}

