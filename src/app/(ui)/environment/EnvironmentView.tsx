import { Page } from '@/app/components/Page'
import { Divider } from '@/app/components/ui/divider'
import { KeyValue, KeyValueRow } from '@/app/components/ui/key-value'
import { InlineAlert } from '@/app/components/ui/note'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/app/components/ui/table'
import { Tag } from '@/app/components/ui/tag'
import { cn } from '@/lib/utils'
import type { EnvironmentRow } from '../../../lib/environment'
import { BUILD_INFO } from '../../../lib/build-info'

const STAND_IN_VALUE = /^\((not set|empty string|default: .*)\)$/

export function EnvironmentView({ rows }: { rows: EnvironmentRow[] }) {
  const groups = groupRows(rows)

  return (
    <Page tab="Environment" title="Environment" count={`${variables(rows.length)} · read only`}>
      <Divider name="Build" />
      <KeyValue>
        <KeyValueRow label="Version" mono>
          {BUILD_INFO.version}
        </KeyValueRow>
        <KeyValueRow label="Commit" mono>
          {BUILD_INFO.gitSha}
        </KeyValueRow>
      </KeyValue>

      <div className="mt-space-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,860px),1fr))] items-start gap-space-6">
        {groups.map((group) => (
          <section key={group.category} aria-label={group.category} className="min-w-0">
            <Divider name={group.category} meta={variables(group.rows.length)} />
            <Table stack>
              <TableHeader>
                <tr>
                  <TableHead className="w-[28%]">Name</TableHead>
                  <TableHead className="w-[21%]">Value</TableHead>
                  <TableHead className="w-[10%]">Status</TableHead>
                  <TableHead>Description</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {group.rows.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell mono className="font-semibold wrap-anywhere">
                      {row.name}
                    </TableCell>
                    <TableCell mono line label="Value" className={cn('wrap-anywhere', isStandIn(row) && 'text-ink-muted')}>
                      {row.value}
                    </TableCell>
                    <TableCell>
                      <StatusTag status={row.status} />
                    </TableCell>
                    <TableCell line className="text-small text-ink-muted">
                      <Description row={row} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        ))}
      </div>
    </Page>
  )
}

function variables(count: number): string {
  return `${count} ${count === 1 ? 'variable' : 'variables'}`
}

function isStandIn(row: EnvironmentRow): boolean {
  return row.valueHidden === true || row.status === 'default' || row.status === 'unset' || STAND_IN_VALUE.test(row.value)
}

function StatusTag({ status }: { status: EnvironmentRow['status'] }) {
  if (status === 'set') return <Tag tone="ok">set</Tag>
  if (status === 'default') return <Tag>default</Tag>
  return (
    <Tag tone="alert" problem>
      {status}
    </Tag>
  )
}

function Description({ row }: { row: EnvironmentRow }) {
  const allowed = row.possibleValues ?? []
  if (!row.problem && allowed.length === 0) return row.description

  return (
    <div className="grid gap-1">
      <span>{row.description}</span>
      {allowed.length > 0 && (
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-label text-ink-muted">Allowed values</span>
          {allowed.map((value) => (
            <code key={value} className="rounded-card bg-chip px-[5px] py-px font-mono text-[0.9em] text-ink">
              {value}
            </code>
          ))}
        </span>
      )}
      {row.problem && <InlineAlert>{row.problem}</InlineAlert>}
    </div>
  )
}

function groupRows(rows: EnvironmentRow[]): Array<{ category: string; rows: EnvironmentRow[] }> {
  const groups = new Map<string, EnvironmentRow[]>()
  for (const row of rows) {
    const group = groups.get(row.category) ?? []
    group.push(row)
    groups.set(row.category, group)
  }
  return [...groups.entries()].map(([category, groupedRows]) => ({ category, rows: groupedRows }))
}
