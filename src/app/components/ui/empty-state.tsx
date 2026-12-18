import * as React from "react"

import { cn } from "@/lib/utils"

function EmptyState({
  title,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  /** One mono line saying what is missing. */
  title: React.ReactNode
  /** One button that starts filling it, when there is something to start. */
  action?: React.ReactNode
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn("ruled-lines grid justify-items-start px-space-4 py-line", className)}
      {...props}
    >
      <p className="font-mono text-block-title leading-(--line)">{title}</p>
      {children != null && (
        <p className="font-sans text-ui leading-(--line) text-ink-muted">{children}</p>
      )}
      {action != null && <div className="mt-[11px] mb-[18px]">{action}</div>}
    </div>
  )
}

export { EmptyState }
