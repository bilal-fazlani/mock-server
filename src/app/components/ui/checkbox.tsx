"use client"

import * as React from "react"
import { Checkbox as CheckboxPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer inline-grid size-4 shrink-0 cursor-pointer place-content-center rounded-card border border-solid border-edge bg-card p-0 disabled:cursor-not-allowed disabled:border-dashed data-[state=checked]:border-ink data-[state=checked]:bg-ink",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="-mt-0.5 block h-[9px] w-[5px] rotate-45 border-0 border-r-2 border-b-2 border-solid border-desk"
      />
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
