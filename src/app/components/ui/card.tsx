import * as React from "react"

import { cn } from "@/lib/utils"
import { Tab, type TabTone } from "./tab"

function Card({
  tab,
  tabTone,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** Files the card under a kind or a group; the corner under the tab is square. */
  tab?: React.ReactNode
  tabTone?: TabTone
}) {
  const card = (
    <div
      data-slot="card"
      className={cn(
        "rounded-card border border-solid border-edge bg-card text-ink",
        tab != null && "w-full rounded-tl-none",
        tab == null && className
      )}
      {...props}
    />
  )
  if (tab == null) return card
  return (
    <div data-slot="tabbed" className={cn("flex min-w-0 flex-col items-start", className)}>
      <Tab tone={tabTone}>{tab}</Tab>
      {card}
    </div>
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      data-slot="card-title"
      className={cn(
        "m-0 flex items-center gap-space-2 border-b-2 border-solid border-red px-3.5 pt-[13px] pb-[9px] font-mono text-block-title",
        className
      )}
      {...props}
    />
  )
}

function CardBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-body"
      className={cn("px-3.5 pt-space-3 pb-3.5", className)}
      {...props}
    />
  )
}

/** Decoration for a standalone card; never on a card that scrolls. */
function CardHole({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="card-hole"
      aria-hidden="true"
      className={cn(
        "mx-auto my-space-3 block size-3 rounded-[50%] border border-solid border-edge bg-desk",
        className
      )}
      {...props}
    />
  )
}

export { Card, CardTitle, CardBody, CardHole }
