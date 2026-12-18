import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({
  className,
  mono = false,
  ...props
}: React.ComponentProps<"textarea"> & { mono?: boolean }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "ruled-lines min-h-[110px] w-full min-w-0 resize-y rounded-card border border-solid border-edge bg-card px-2.5 py-[7px] font-sans text-ui leading-[var(--line)] text-ink [background-position:0_7px] placeholder:text-ink-muted placeholder:opacity-100 [&[readonly]]:bg-chip [&[readonly]]:text-ink-muted disabled:cursor-not-allowed disabled:border-dashed disabled:text-ink-muted aria-invalid:border-2 aria-invalid:px-[9px] aria-invalid:py-[6px] aria-invalid:[background-position:0_6px]",
        mono && "font-mono text-code leading-[var(--line)]",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
