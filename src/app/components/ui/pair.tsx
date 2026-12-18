import * as React from "react"

import { cn } from "@/lib/utils"

function Pair({
  place,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  /** Where the value sits (`query`, `header`, a namespace); left out for a one-segment path. */
  place?: React.ReactNode
}) {
  return (
    <span
      data-slot="pair"
      className={cn(
        "inline-flex max-w-full overflow-hidden rounded-card border border-solid border-edge bg-card align-middle font-mono text-[12px] leading-4 text-ink",
        className
      )}
      {...props}
    >
      {place != null && (
        <span className="flex-none border-r border-solid border-edge bg-chip px-1.5 pt-[3px] pb-0.5 text-ink-muted">
          {place}
        </span>
      )}
      <span className="min-w-0 px-1.5 pt-[3px] pb-0.5 font-semibold wrap-anywhere">{children}</span>
    </span>
  )
}

export { Pair }
