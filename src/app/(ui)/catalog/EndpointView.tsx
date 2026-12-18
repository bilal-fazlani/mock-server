import Link from 'next/link'
import { Save, Server, UserRound } from 'lucide-react'
import { buildEndpointRequestExample } from '../../../lib/catalog/request-example'
import {
  parseProfileIdSelector,
  parseSelector,
  type DirectSelector,
  type ProfileIdSelector,
  type Selector,
} from '../../../lib/catalog/selector'
import type { Catalog, EndpointDef, SystemDef } from '../../../lib/catalog/types'
import { KeyValue, KeyValueRow } from '../../components/ui/key-value'
import { Stamp } from '../../components/ui/stamp'
import { Tag } from '../../components/ui/tag'
import { MethodBadge } from '../../components/MethodBadge'
import { Page } from '../../components/Page'
import { SchemaBadge } from '../../components/SchemaBadge'
import { catalogSystemHref } from './CatalogView'
import { CopyCurlButton } from './CopyCurlButton'
import { EndpointScenarios } from './EndpointScenarios'
import type { ScenarioView } from './scenario-view'

export function EndpointView({
  system,
  endpoint,
  scenarios,
  baseUrl,
  showBaseUrl,
  catalog,
}: {
  system: SystemDef
  endpoint: EndpointDef
  scenarios: ScenarioView[]
  baseUrl: string | null
  showBaseUrl: boolean
  catalog: Catalog
}) {
  const mockType = endpoint.mockType ?? 'profiled'
  const captureProfileKeys = endpoint.captureProfileKeys ?? []
  const current = { systemSlug: system.slug, endpointSlug: endpoint.slug }
  const profileSelector = endpoint.profileIdSelector
    ? parseProfileIdSelectorSafely(endpoint.profileIdSelector)
    : null
  const profileViaKey = profileSelector?.source === 'profileKey'
  return (
    <Page
      tab={system.displayName}
      back={{ href: catalogSystemHref(system.slug), label: 'Catalog' }}
      title={
        <>
          <span className="inline-flex self-center">
            <MethodBadge method={endpoint.method} />
          </span>
          {endpoint.path}
          <span className="font-sans text-body font-normal text-ink-muted">{endpoint.displayName}</span>
          {mockType === 'global' && (
            <Stamp color="blue" className="self-center">
              global
            </Stamp>
          )}
          {endpoint.schema && (
            <span className="inline-flex self-center">
              <SchemaBadge />
            </span>
          )}
        </>
      }
      actions={<CopyCurlButton example={buildEndpointRequestExample(endpoint)} port={system.port} />}
    >
      <KeyValue aria-label="Endpoint configuration">
        <KeyValueRow label="System" icon={<Server aria-hidden="true" />}>
          <strong className="font-semibold">{system.displayName}</strong>
          {showBaseUrl &&
            (baseUrl ? (
              <code className="font-mono text-small text-ink-muted">{baseUrl}</code>
            ) : (
              <Tag tone="alert" problem>
                base URL not set
              </Tag>
            ))}
        </KeyValueRow>
        {mockType === 'profiled' && endpoint.profileIdSelector && (
          <KeyValueRow
            label={
              profileViaKey ? (
                <span title="Profile resolved via a previously captured key">Profile via</span>
              ) : (
                'Profile'
              )
            }
            icon={<UserRound aria-hidden="true" />}
          >
            <ProfileSelectorDisplay raw={endpoint.profileIdSelector} catalog={catalog} current={current} />
          </KeyValueRow>
        )}
        {mockType === 'profiled' && captureProfileKeys.length > 0 && (
          <KeyValueRow
            label={
              <span title="Stores each key → this profile, so later calls can correlate by key alone">
                Captures
              </span>
            }
            icon={<Save aria-hidden="true" />}
          >
            <span className="flex flex-col items-start gap-space-1">
              {captureProfileKeys.map((capture) => (
                <span
                  key={`${capture.namespace}:${capture.keySelector}`}
                  className="inline-flex flex-wrap items-center gap-space-2"
                >
                  <NamespaceChip namespace={capture.namespace} catalog={catalog} current={current} />
                  <span className="text-ink-muted">from</span>
                  <SelectorDisplay raw={capture.keySelector} />
                </span>
              ))}
            </span>
          </KeyValueRow>
        )}
      </KeyValue>

      <EndpointScenarios scenarios={scenarios} showBaseUrl={showBaseUrl} />
    </Page>
  )
}

function ProfileSelectorDisplay({
  raw,
  catalog,
  current,
}: {
  raw: string
  catalog: Catalog
  current: EndpointRef
}) {
  const selector = parseProfileIdSelectorSafely(raw)
  if (selector?.source === 'profileKey') {
    const nestedRaw = raw.slice(`profileKey:${selector.namespace}:`.length)
    return (
      <span className="flex min-w-0 flex-col gap-space-1">
        <span className="inline-flex flex-wrap items-center gap-space-2">
          <NamespaceChip namespace={selector.namespace} catalog={catalog} current={current} />
          <span className="text-ink-muted">from</span>
          <SelectorDisplay raw={nestedRaw} />
        </span>
        <span className="font-sans text-small text-ink-muted">
          Needs a mapping captured by an earlier call. Responds 404 until then.
        </span>
      </span>
    )
  }

  if (selector?.source === 'bearer') {
    return selector.claim ? (
      <SelectorValue value={selector.claim} source="read from a claim of the bearer token" />
    ) : (
      <SelectorValue value="bearer" source="the whole bearer token" />
    )
  }

  return <SelectorDisplay raw={raw} />
}

function parseProfileIdSelectorSafely(raw: string): ProfileIdSelector | null {
  try {
    return parseProfileIdSelector(raw)
  } catch {
    return null
  }
}

interface EndpointRef {
  systemSlug: string
  endpointSlug: string
}

function NamespaceChip({
  namespace,
  catalog,
  current,
}: {
  namespace: string
  catalog: Catalog
  current: EndpointRef
}) {
  const usage = collectNamespaceUsage(catalog, namespace)
  return (
    <span className="group relative inline-flex rounded-card" tabIndex={0}>
      <Tag tone="pick" className="cursor-help underline decoration-dotted decoration-1 underline-offset-[3px]">
        {namespace}
      </Tag>
      <span
        className="absolute left-0 top-full z-40 hidden w-max max-w-[360px] pt-2 group-hover:block group-focus-within:block"
        role="tooltip"
      >
        <span className="flex w-[290px] flex-col gap-space-3 rounded-card border border-solid border-edge bg-card p-space-3 font-sans text-small text-ink">
          <span className="font-mono text-block-title">
            Correlation key <code>{namespace}</code>
          </span>
          <UsageSection
            label="Captured by"
            entries={usage.capturedBy}
            current={current}
            empty="No endpoint captures this key."
          />
          <UsageSection
            label="Resolves profile for"
            entries={usage.resolvedBy}
            current={current}
            empty="No endpoint resolves profiles from this key."
          />
        </span>
      </span>
    </span>
  )
}

function UsageSection({
  label,
  entries,
  current,
  empty,
}: {
  label: string
  entries: NamespaceUsageEntry[]
  current: EndpointRef
  empty: string
}) {
  return (
    <span className="flex flex-col gap-space-1">
      <span className="font-mono text-label text-ink-muted">{label}</span>
      {entries.length === 0 ? (
        <span>{empty}</span>
      ) : (
        entries.map(({ system, endpoint }) => {
          const key = `${system.slug}/${endpoint.slug}`
          const isCurrent =
            system.slug === current.systemSlug && endpoint.slug === current.endpointSlug
          if (isCurrent) {
            return (
              <span
                key={key}
                className="flex min-w-0 items-baseline gap-space-2"
              >
                <code className="flex-none font-mono text-tag text-ink-muted">
                  {endpoint.method.toUpperCase()}
                </code>
                <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                  {endpoint.displayName}
                </span>
                <span className="flex-none text-ink-muted">this endpoint</span>
              </span>
            )
          }
          return (
            <Link
              key={key}
              href={`/catalog/${system.slug}/${endpoint.slug}`}
              className="flex min-w-0 items-baseline gap-space-2"
            >
              <code className="flex-none font-mono text-tag text-ink-muted">
                {endpoint.method.toUpperCase()}
              </code>
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {endpoint.displayName}
              </span>
            </Link>
          )
        })
      )}
    </span>
  )
}

interface NamespaceUsageEntry {
  system: SystemDef
  endpoint: EndpointDef
}

function collectNamespaceUsage(
  catalog: Catalog,
  namespace: string,
): { capturedBy: NamespaceUsageEntry[]; resolvedBy: NamespaceUsageEntry[] } {
  const capturedBy: NamespaceUsageEntry[] = []
  const resolvedBy: NamespaceUsageEntry[] = []
  for (const system of catalog.systems) {
    for (const endpoint of system.endpoints) {
      if ((endpoint.captureProfileKeys ?? []).some((c) => c.namespace === namespace)) {
        capturedBy.push({ system, endpoint })
      }
      const selector = endpoint.profileIdSelector
        ? parseSelectorSafely(endpoint.profileIdSelector)
        : null
      if (selector?.source === 'profileKey' && selector.namespace === namespace) {
        resolvedBy.push({ system, endpoint })
      }
    }
  }
  return { capturedBy, resolvedBy }
}

function SelectorDisplay({ raw }: { raw: string | undefined }) {
  if (!raw) return null

  const selector = parseSelectorSafely(raw)
  if (!selector) return <SelectorValue value={raw} />

  if (selector.source === 'profileKey') {
    const nestedRaw = raw.slice(`profileKey:${selector.namespace}:`.length)
    return (
      <span className="inline-flex flex-wrap items-center gap-space-2">
        <Tag tone="pick">{selector.namespace}</Tag>
        <span className="text-ink-muted">from</span>
        <SelectorDisplay raw={nestedRaw} />
      </span>
    )
  }

  return <DirectSelectorDisplay selector={selector} raw={raw} />
}

function parseSelectorSafely(raw: string): Selector | null {
  try {
    return parseSelector(raw)
  } catch {
    return null
  }
}

const DIRECT_SOURCE: Record<DirectSelector['source'], string> = {
  body: 'read from the request body',
  path: 'read from the path',
  query: 'read from the query string',
  header: 'read from a header',
}

function DirectSelectorDisplay({ selector, raw }: { selector: DirectSelector; raw: string }) {
  return (
    <SelectorValue
      value={selector.source === 'body' ? raw : selector.name}
      source={DIRECT_SOURCE[selector.source]}
    />
  )
}

/** A selector as the design's key-value value: the name in an outline Tag, where it is read from beside it. */
function SelectorValue({ value, source }: { value: string; source?: string }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-space-2">
      <Tag tone="outline" className="whitespace-normal [overflow-wrap:anywhere]">
        {value}
      </Tag>
      {source && <span className="text-ink-muted">{source}</span>}
    </span>
  )
}
