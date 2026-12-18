import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const tabVariants = cva(
  "inline-flex items-center gap-1.5 rounded-t-tab border border-b-0 border-solid border-edge font-mono font-medium whitespace-nowrap text-tab-ink",
  {
    variants: {
      tone: {
        manila: "bg-manila",
        tip: "bg-tab-tip",
        warn: "bg-tab-warn",
        info: "bg-tab-info",
      },
      size: {
        default: "px-[9px] pt-1.5 pb-[5px] text-label leading-none",
        page: "px-2.5 pt-[7px] pb-1.5 text-button-small leading-none",
      },
    },
    defaultVariants: {
      tone: "manila",
      size: "default",
    },
  }
)

type TabTone = NonNullable<VariantProps<typeof tabVariants>["tone"]>

function Tab({
  className,
  tone = "manila",
  size = "default",
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof tabVariants>) {
  return (
    <span
      data-slot="tab"
      data-tone={tone}
      className={cn(tabVariants({ tone, size }), className)}
      {...props}
    />
  )
}

export { Tab, tabVariants, type TabTone }
