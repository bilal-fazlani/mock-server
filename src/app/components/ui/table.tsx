import * as React from "react"

import { cn } from "@/lib/utils"
import { Tab } from "./tab"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <table
      data-slot="table"
      className={cn(
        "w-full border-collapse font-sans text-ui",
        "[&_td>a]:font-semibold [&_td>a]:text-ink [&_td>a]:no-underline [&_td>a:hover]:text-link [&_td>a:hover]:underline [&_td>a:hover]:decoration-1 [&_td>a:hover]:underline-offset-3",
        "[[data-slot=divider]+&_th]:border-b-rule [[data-slot=divider]+&_th]:pt-space-2",
        className
      )}
      {...props}
    />
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={className} {...props} />
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={className} {...props} />
}

function TableRow({
  className,
  link = false,
  ...props
}: React.ComponentProps<"tr"> & {
  /** The row opens something: it fills `chip` on hover. */
  link?: boolean
}) {
  return (
    <tr
      data-slot="table-row"
      className={cn(link && "cursor-pointer hover:bg-chip", "aria-expanded:bg-chip", className)}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "border-b border-solid border-edge pr-space-3 pb-1.5 text-left align-bottom font-mono text-label whitespace-nowrap text-ink-muted first:pl-space-2 last:pr-space-2",
        className
      )}
      {...props}
    />
  )
}

function TableCell({
  className,
  mono = false,
  empty = false,
  children,
  ...props
}: React.ComponentProps<"td"> & {
  /** Identifiers, paths, timestamps and values are mono. */
  mono?: boolean
  /** An empty cell: an em dash in `ink-muted`. */
  empty?: boolean
}) {
  return (
    <td
      data-slot="table-cell"
      data-empty={empty || undefined}
      className={cn(
        "border-b border-solid border-rule pt-2 pr-space-3 pb-[7px] align-top first:pl-space-2 last:pr-space-2",
        mono && "font-mono text-small",
        empty && "text-ink-muted",
        className
      )}
      {...props}
    >
      {empty ? "—" : children}
    </td>
  )
}

function TableDivider({
  name,
  colSpan,
  className,
  ...props
}: Omit<React.ComponentProps<"tr">, "children"> & {
  name: React.ReactNode
  colSpan: number
}) {
  return (
    <tr data-slot="table-divider" className={cn("group/divider", className)} {...props}>
      <td
        colSpan={colSpan}
        className="border-b border-solid border-edge px-0 pt-space-3 pb-0 leading-0 group-first/divider:pt-space-2"
      >
        <Tab className="ml-space-2">{name}</Tab>
      </td>
    </tr>
  )
}

function TableEnd({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="table-end"
      className={cn("mt-space-3 text-center font-mono text-label text-ink-muted", className)}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableDivider, TableEnd }
