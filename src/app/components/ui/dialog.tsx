"use client"

import * as React from "react"
import { XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { Tab } from "./tab"

/** What kind of card the dialog is; `warning` confirms something that cannot be undone. */
type DialogTab = "scenario" | "profile" | "warning"

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "m-0 flex min-w-0 flex-wrap items-center gap-space-2 font-mono text-block-title [overflow-wrap:anywhere] [&_code]:text-[length:inherit]",
        className
      )}
      {...props}
    />
  )
}

/**
 * A tabbed index card on the scrim. `title` is drawn on the red rule with the
 * close button; put the content in `DialogBody` and a confirm dialog's actions
 * in `DialogFooter`. `size="code"` lets a dialog that shows code grow to 800px.
 */
function DialogContent({
  tab,
  title,
  size = "default",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.Content>, "title"> & {
  tab: DialogTab
  title: React.ReactNode
  size?: "default" | "code"
}) {
  return (
    <DialogPrimitive.Portal data-slot="dialog-portal">
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="fixed inset-0 z-50 bg-scrim duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-tab={tab}
        className={cn(
          "fixed top-1/2 left-1/2 z-50 flex max-h-[85vh] -translate-x-1/2 -translate-y-1/2 flex-col items-start duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
          size === "code" ? "w-[min(800px,calc(100vw-32px))]" : "w-[min(560px,calc(100vw-32px))]",
          className
        )}
        {...props}
      >
        <Tab tone={tab === "warning" ? "warn" : "manila"}>{tab}</Tab>
        <div
          data-slot="dialog-card"
          className="flex min-h-0 w-full flex-col overflow-y-auto rounded-card rounded-tl-none border border-solid border-edge bg-card text-ink"
        >
          <div
            data-slot="dialog-header"
            className="flex items-center gap-space-2 border-b-2 border-solid border-red px-3.5 pt-[13px] pb-[9px]"
          >
            <DialogTitle>{title}</DialogTitle>
            <DialogPrimitive.Close asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close"
                className="-mt-2 -mr-2 -mb-1.5 ml-auto"
              >
                <XIcon aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          {children}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("grid gap-space-3 px-3.5 pt-space-3 pb-space-4 font-sans text-body", className)}
      {...props}
    />
  )
}

/** Cancel (ghost) then the one primary button that names the act. A dialog that only shows something has none. */
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex justify-end gap-space-2 border-t border-solid border-rule px-3.5 py-space-3 phone:flex-col-reverse",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  type DialogTab,
}
