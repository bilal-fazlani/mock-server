import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

const tagVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-[5px] whitespace-nowrap rounded-card px-1.5 pt-[5px] pb-1 font-mono text-tag [&>svg]:-my-px [&>svg]:size-3 [&>svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "bg-chip text-ink",
        ok: "bg-tab-tip text-tab-ink",
        pick: "bg-manila text-tab-ink",
        alert: "bg-tab-warn text-tab-ink",
        info: "bg-tab-info text-tab-ink",
        outline: "border border-solid border-edge bg-transparent px-[5px] pt-1 pb-[3px] text-ink",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  }
)

type TagTone = NonNullable<VariantProps<typeof tagVariants>["tone"]>

function Tag({
  className,
  tone = "neutral",
  problem = false,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  tone?: TagTone
  /** An alert that reports a problem (not a mocked status) carries the alert icon. */
  problem?: boolean
}) {
  return (
    <span
      data-slot="tag"
      data-tone={tone}
      className={cn(tagVariants({ tone }), className)}
      {...props}
    >
      {problem && <TriangleAlert aria-hidden="true" />}
      {children}
    </span>
  )
}

function Count({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="count"
      className={cn("font-mono text-small leading-none font-medium text-ink-muted", className)}
      {...props}
    />
  )
}

export { Tag, Count, tagVariants, type TagTone }
