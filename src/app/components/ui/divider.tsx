import * as React from "react"

import { cn } from "@/lib/utils"
import { Tab } from "./tab"

function Divider({
  name,
  detail,
  meta,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  name: React.ReactNode
  /** A fact about the group, read beside its name; `meta` sits at the far end. */
  detail?: React.ReactNode
  meta?: React.ReactNode
}) {
  return (
    <div
      data-slot="divider"
      className={cn(
        "mt-space-6 flex items-end gap-space-3 border-b border-solid border-edge first:mt-0",
        className
      )}
      {...props}
    >
      <Tab>{name}</Tab>
      {detail != null && (
        <span className="min-w-0 pb-1 font-mono text-[12px] leading-4 text-ink-muted [overflow-wrap:anywhere]">
          {detail}
        </span>
      )}
      {meta != null && (
        <span className="ml-auto flex-none pb-1 font-mono text-label text-ink-muted">{meta}</span>
      )}
    </div>
  )
}

export { Divider }
