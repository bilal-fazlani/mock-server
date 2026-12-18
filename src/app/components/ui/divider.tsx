import * as React from "react"

import { cn } from "@/lib/utils"
import { Tab } from "./tab"

function Divider({
  name,
  meta,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  name: React.ReactNode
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
      {meta != null && (
        <span className="ml-auto pb-1 font-mono text-label text-ink-muted">{meta}</span>
      )}
    </div>
  )
}

export { Divider }
