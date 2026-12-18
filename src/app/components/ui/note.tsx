import * as React from "react"
import { TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { Tab, type TabTone } from "./tab"

type NoteKind = "note" | "saved" | "tip" | "warning" | "info"

const NOTE_TONE: Record<NoteKind, TabTone> = {
  note: "manila",
  saved: "tip",
  tip: "tip",
  warning: "warn",
  info: "info",
}

function Note({
  kind,
  title,
  action,
  landing = false,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  kind: NoteKind
  title?: React.ReactNode
  action?: React.ReactNode
  /** Its tab rises from behind the card as it appears: it answers what the user just did. */
  landing?: boolean
}) {
  return (
    <div
      data-slot="note"
      data-kind={kind}
      className={cn("flex min-w-0 flex-col items-start", className)}
      {...props}
    >
      <Tab tone={NOTE_TONE[kind]} className={landing ? "animate-tab-rise" : undefined}>
        {kind}
      </Tab>
      <div className="flex w-full items-start gap-space-3 rounded-card rounded-tl-none border border-solid border-edge bg-card px-space-3 pt-[9px] pb-2.5 font-sans text-small text-ink">
        <div className="min-w-0 flex-1 wrap-anywhere">
          {title && (
            <strong className="mb-space-2 block border-b border-solid border-rule pt-0.5 pb-2 font-mono text-button-small leading-none font-semibold">
              {title}
            </strong>
          )}
          {children}
        </div>
        {action && (
          <div data-slot="note-actions" className="-mt-0.5 -mr-1 -mb-[3px] flex items-center gap-space-2">
            {action}
          </div>
        )}
      </div>
    </div>
  )
}

function InlineAlert({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="inline-alert"
      className={cn("flex items-start gap-1.5 font-sans text-small text-ink", className)}
      {...props}
    >
      <TriangleAlert aria-hidden="true" className="mt-[3px] size-icon-small shrink-0" />
      <span className="min-w-0">{children}</span>
    </div>
  )
}

export { Note, InlineAlert, type NoteKind }
