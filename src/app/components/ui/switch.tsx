"use client"

import * as React from "react"
import { Switch as SwitchPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/** A square thumb in a 30px track; on moves it right and fills the track `tab-tip`. */
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-4 w-[30px] shrink-0 cursor-pointer items-center justify-start rounded-card border border-solid border-edge bg-card px-0.5 py-0 disabled:cursor-not-allowed disabled:border-dashed data-[state=checked]:bg-tab-tip",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-2.5 rounded-[2px] bg-ink-muted transition-transform duration-150 motion-reduce:transition-none data-[state=checked]:translate-x-[14px] data-[state=checked]:bg-tab-ink"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
