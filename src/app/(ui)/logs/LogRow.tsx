'use client'

import { Fragment, useEffect, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { ArrowUpRight, Check, ChevronRight, CircleCheck, CircleX, Copy, Server, TriangleAlert, UserRound } from 'lucide-react'
import Link from 'next/link'
import { formatTimestamp } from '../../../lib/format'
import type { ValidationIssues, ValidationResult } from '../../../lib/logs/store'
import type { ProfileChange } from '../../../lib/profiles/changes'
import { systemOrigin } from '../system-origin'
import { profileWasMissing } from './profile-presence'
import { ProfileChanges } from './ProfileChanges'
import type { LogSearchKey } from './search'
import type { LogBodyHtml, LogDetailResponse, LogEntryView, LogSummaryView } from './types'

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
  ]
  return `grid items-center gap-x-3 px-3 ${GRID_TEMPLATES[columns.join('_')]}`
}

// Tailwind only sees class names written out in full, so every combination is spelled here.
const GRID_TEMPLATES: Record<string, string> = {
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)_minmax(0,1fr)':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)_minmax(0,1fr)]',
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)_minmax(0,1fr)':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)_minmax(0,1fr)]',
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,1.7fr)]',
  '14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)':
    'grid-cols-[14px_92px_44px_52px_minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.7fr)]',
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
  endpointRoutes = {},
  resolverScenarios = [],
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
  endpointRoutes?: Record<string, { method: string; path: string }>
  resolverScenarios?: string[]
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

  // An admin entry has nothing to expand to unless it recorded a profile save's changes.
  const expandable = entry.kind !== 'admin' || (entry.trace.profileChanges?.length ?? 0) > 0
  const toggle = expandable
    ? {
        role: 'button',
        tabIndex: 0,
        onClick: () => setExpanded(!expanded),
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setExpanded(!expanded)
          }
        },
        'aria-expanded': expanded,
      }
    : { title: entry.logId }

  return (
    <article
      className={`group border-b border-border last:border-b-0 ${isError ? 'shadow-[inset_3px_0_0_#d92d20]' : ''} ${expanded ? 'bg-background/40' : ''}`}
    >
      <div
        {...toggle}
        className={`${logRowGridClass(showSystem, showProfile)} py-[7px] text-[0.84rem] ${expandable ? 'cursor-pointer hover:bg-[var(--accent-tint)] focus-visible:bg-[var(--accent-tint)] focus-visible:outline-none' : ''}`}
      >
        {expandable ? (
          <ChevronRight
            className={`size-3.5 text-muted-foreground transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`}
            aria-hidden="true"
          />
        ) : (
          <span />
        )}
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
              {entry.trace.profileCreated ? 'profile created' : entry.trace.adminAction?.replaceAll('_', ' ')}
            </span>
            {showSystem && <span />}
            <span className="min-w-0 truncate text-muted-foreground">
              {entry.trace.adminEndpoint
                ? endpointLabelBySlug(endpointLabels, entry.trace.adminEndpoint)
                : entry.trace.profileChanges && !entry.trace.profileCreated
                  ? changesSummary(entry.trace.profileChanges, endpointLabels)
                  : null}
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
                filterButton(
                  'scenario',
                  entry.trace.scenario === 'real' ? 'passthrough' : entry.trace.scenario,
                  entry.trace.resolver
                    ? `${entry.trace.resolver.slug} → ${scenarioLabel(entry.trace.scenario)}`
                    : entry.trace.scenario === 'real'
                      ? 'passthrough'
                      : scenarioLabel(entry.trace.scenario),
                  'text-foreground',
                )
              ) : null}
              {validationAlerts(entry.trace.validation, entry.error?.code).map((alert) => (
                <ValidationIcon
                  key={alert.side}
                  side={alert.side === 'request' ? 'Request' : 'Response'}
                  result={alert.result}
                  total={alert.issues?.total}
                />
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
      </div>
      {expanded &&
        expandable &&
        (detail ? (
          <LogDetail
            entry={detail}
            bodyHtml={bodyHtml}
            copied={copied}
            setCopied={setCopied}
            captureSelectorLabels={captureSelectorLabels}
            scenarioLabels={scenarioLabels}
            endpointLabels={endpointLabels}
            endpointRoutes={endpointRoutes}
            resolverScenarios={resolverScenarios}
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
  scenarioLabels,
  endpointLabels,
  endpointRoutes,
  resolverScenarios,
  port,
}: {
  entry: LogEntryView
  bodyHtml?: LogBodyHtml
  copied: boolean
  setCopied: (v: boolean) => void
  captureSelectorLabels: Record<string, string>
  scenarioLabels: Record<string, string>
  endpointLabels: Record<string, string>
  endpointRoutes: Record<string, { method: string; path: string }>
  resolverScenarios: string[]
  port: number | undefined
}) {
  const trace = entry.trace
  const scenario = scenarioView(entry, scenarioLabels)
  const timing = timingView(entry)
  const metaTiming = entry.response ? null : timing
  const captureSelector = (namespace: string) =>
    entry.system && entry.endpoint
      ? captureSelectorLabels[captureSelectorLabelKey(entry.system, entry.endpoint, namespace)]
      : undefined
  const schemaErrorSide = entry.error ? SCHEMA_ERROR_SIDES[entry.error.code] : undefined
  const hasTraceFlow =
    entry.kind === 'request' && !!entry.error && !(schemaErrorSide && trace.validation?.[schemaErrorSide])
  const hasTraceMeta =
    trace.upstream ||
    trace.profileResolution ||
    scenario ||
    metaTiming ||
    trace.captures?.length
  return (
    <div className="flex flex-col gap-3 border-t border-border bg-background pb-3.5 pl-9 pr-3.5 pt-3">
      {hasTraceFlow && (
        <div className="flex flex-col gap-1.5">
          {entry.error && (
            <span className="inline-flex items-center gap-1.5 text-[0.85rem]" title={entry.error.code}>
              <CircleX className="size-3.5 flex-none stroke-[2.4] text-[#d92d20]" aria-hidden="true" />
              <span className="text-foreground [overflow-wrap:anywhere]">{entry.error.message}</span>
            </span>
          )}
        </div>
      )}

      {entry.trace.profileChanges && entry.trace.profileChanges.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className={traceMetaDtTextClass}>{entry.trace.profileCreated ? 'created with' : 'changed'}</span>
          <ProfileChanges
            changes={entry.trace.profileChanges}
            created={entry.trace.profileCreated}
            labels={{ endpointLabels, endpointRoutes, scenarioLabels, resolverScenarios }}
          />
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
              <dt className={traceMetaDtClass}>profile id</dt>
              <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1.5">
                <ProfileResolutionValue
                  resolution={trace.profileResolution}
                  profileId={entry.profileId}
                  missing={profileWasMissing(entry)}
                />
              </dd>
            </>
          )}
          {scenario && (
            <>
              <dt className={traceMetaDtClass}>scenario</dt>
              <dd className="m-0 flex min-h-7 min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="font-medium text-foreground [overflow-wrap:anywhere]">{scenario.name}</span>
                <span className="text-muted-foreground/60" aria-hidden="true">
                  ·
                </span>
                <span
                  className="text-secondary-foreground underline decoration-muted-foreground/40 decoration-dotted underline-offset-2"
                  title={scenario.explanation}
                >
                  {scenario.reason}
                </span>
                {scenario.change && (
                  <Link
                    href={scenario.change.href}
                    className="ml-1 inline-flex items-center gap-0.5 text-[0.75rem] text-muted-foreground hover:text-foreground"
                  >
                    {scenario.change.label}
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </Link>
                )}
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
        </dl>
      )}

      {entry.request && (
        <PayloadBlock
          label="Request"
          payload={entry.request}
          html={bodyHtml.request}
          validation={trace.validation?.request}
          issues={trace.validation?.issues?.request}
        />
      )}
      {entry.response && (
        <PayloadBlock
          label="Response"
          payload={entry.response}
          meta={timing?.value}
          html={bodyHtml.response}
          validation={trace.validation?.response}
          issues={trace.validation?.issues?.response}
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

/** Errors that only report a failed schema check, which that side's heading already shows in full. */
const SCHEMA_ERROR_SIDES: Record<string, ValidationSide> = {
  request_schema_invalid: 'request',
  response_schema_invalid: 'response',
}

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
function validationAlerts(validation: ValidationTrace, errorCode?: string): ValidationAlert[] {
  return VALIDATION_SIDES.flatMap((side) => {
    const result = validation?.[side]
    if (result !== 'failed' && result !== 'drift_warning') return []
    if (errorCode && SCHEMA_ERROR_SIDES[errorCode] === side) return []
    return [{ side, result, issues: validation?.issues?.[side] }]
  })
}

function ValidationIssueList({ side, issues }: { side: ValidationSide; issues: ValidationIssues }) {
  const list = issues.list ?? []
  const hidden = issues.total - list.length
  return (
    <ul className="m-0 flex min-w-0 list-none flex-col gap-1 p-0">
      {list.map((issue, i) => (
        <li
          key={`${side}:${issue.path}:${issue.message}:${i}`}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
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
  validation,
  issues,
}: {
  label: 'Request' | 'Response'
  payload: { body: unknown; truncated: boolean; status?: number }
  meta?: string
  /** Shiki markup from the detail route; absent until it arrives, or for string bodies. */
  html?: string
  /** This side's schema check; absent when none ran. */
  validation?: ValidationResult
  issues?: ValidationIssues
}) {
  const hasBody = payload.body !== null && payload.body !== undefined
  // A bodiless side still has something to show: a failed check on its query or
  // headers, or the response's duration, which the collapsed row doesn't carry.
  if (!hasBody && !validation && !meta) return null
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="inline-flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.06em] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          {validation && <ValidationIcon side={label} result={validation} total={issues?.total} />}
          {label}
        </span>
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
      {issues && <ValidationIssueList side={label === 'Request' ? 'request' : 'response'} issues={issues} />}
      {!hasBody ? (
        <p className="m-0 text-[0.75rem] text-muted-foreground">No body.</p>
      ) : html ? (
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

/** A side's schema-check outcome as an icon before its heading, with the outcome in words on hover. */
function ValidationIcon({
  side,
  result,
  total,
}: {
  side: 'Request' | 'Response'
  result: ValidationResult
  total?: number
}) {
  const count = total ? ` — ${total} issue${total === 1 ? '' : 's'}` : ''
  if (result === 'ok') {
    const label = `${side} matches the endpoint schema`
    return (
      <CircleCheck
        className="size-3.5 flex-none stroke-[2.4] text-[var(--success)]"
        role="img"
        aria-label={label}
      >
        <title>{label}</title>
      </CircleCheck>
    )
  }
  if (result === 'failed') {
    const label = `${side} doesn't match the endpoint schema${count}`
    return (
      <CircleX className="size-3.5 flex-none stroke-[2.4] text-[#d92d20]" role="img" aria-label={label}>
        <title>{label}</title>
      </CircleX>
    )
  }
  const label = `${side} drifted from the endpoint schema — a warning only, nothing was blocked${count}`
  return (
    <TriangleAlert
      className="size-3.5 flex-none stroke-[2.4] text-[var(--warning-text)]"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
    </TriangleAlert>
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

/** An endpoint's name from its slug alone, as admin entries carry no system. */
function endpointLabelBySlug(endpointLabels: Record<string, string>, slug: string): string {
  const key = Object.keys(endpointLabels).find((k) => k.endsWith(`/${slug}`))
  return key ? endpointLabels[key] : slug
}

/** What a change is to, in the words the profile page uses. */
function changeSubject(change: ProfileChange, endpointLabels: Record<string, string>): string {
  if (change.field === 'displayName') return 'Display name'
  if (change.field === 'ttl') return 'Expiry'
  return change.endpoint ? endpointLabelBySlug(endpointLabels, change.endpoint) : 'Scenario'
}

/**
 * Which things a save changed, by name, for the collapsed row: the same shape
 * however many there are. The values themselves are in the expanded entry.
 */
function changesSummary(
  changes: ProfileChange[],
  endpointLabels: Record<string, string>,
): string {
  return changes.map((change) => changeSubject(change, endpointLabels)).join(', ')
}

interface ScenarioView {
  name: string
  /** Why this scenario, in a few words. */
  reason: string
  /** The same, as a full sentence for the tooltip. */
  explanation: string
  /** Where the pick that chose it can be changed or read. */
  change?: { href: string; label: string }
}

/** What the request served and why, or null when no scenario was chosen. */
function scenarioView(entry: LogEntryView, scenarioLabels: Record<string, string>): ScenarioView | null {
  const { trace } = entry
  if (!trace.scenarioSource) return null
  // An unmatched request is forwarded without a scenario ever being chosen.
  if (!trace.scenario && trace.scenarioSource !== 'unmatched_policy') return null
  const label =
    !trace.scenario || trace.scenario === 'real'
      ? 'Passthrough'
      : entry.system && entry.endpoint
        ? (scenarioLabels[scenarioLabelKey(entry.system, entry.endpoint, trace.scenario)] ?? trace.scenario)
        : trace.scenario
  const name = trace.resolver ? `${trace.resolver.slug} → ${label}` : label
  const profilePage =
    entry.profileId && !profileWasMissing(entry)
      ? { href: `/profiles/${encodeURIComponent(entry.profileId)}`, label: 'Change' }
      : undefined
  const globalMocks = { href: '/global-mocks', label: 'Change' }
  const environment = { href: '/environment', label: 'See setting' }
  switch (trace.scenarioSource) {
    case 'pin':
      return {
        name,
        reason: "profile's pick",
        explanation: 'This profile explicitly selects this scenario for the endpoint.',
        change: profilePage,
      }
    case 'sequence': {
      const step = trace.sequence
      return {
        name,
        reason: step ? `sequence step ${step.step} of ${step.of}, call ${step.served}` : 'sequence',
        explanation:
          'This profile uses a scenario sequence: each call serves the next step, and the last step repeats.',
        change: profilePage,
      }
    }
    case 'implicit':
      return trace.profileResolution
        ? {
            name,
            reason: 'default, nothing picked',
            explanation: "This profile doesn't pick a scenario for this endpoint, so the default served.",
            change: profilePage,
          }
        : {
            name,
            reason: 'default, no global pick',
            explanation: 'No global mock is set for this endpoint, so the default served.',
            change: globalMocks,
          }
    case 'global':
      return {
        name,
        reason: 'global mock',
        explanation: 'The global mock set for this endpoint chose this scenario.',
        change: globalMocks,
      }
    case 'unmocked_policy':
      return {
        name,
        reason: 'no such profile, UNMOCKED_USERS',
        explanation: 'No profile has this ID, so the UNMOCKED_USERS setting chose what to serve.',
        change: environment,
      }
    case 'unmatched_policy':
      return {
        name,
        reason: 'no endpoint matched, UNMATCHED_ENDPOINTS',
        explanation: 'No endpoint matched, so the UNMATCHED_ENDPOINTS setting forwarded the request to the real system.',
        change: environment,
      }
  }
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

