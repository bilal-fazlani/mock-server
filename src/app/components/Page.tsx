import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Tab } from "@/app/components/ui/tab";
import { cn } from "@/lib/utils";

export function Page({
  tab,
  title,
  back,
  count,
  actions,
  meta,
  wide = false,
  dock = false,
  children,
}: {
  /** The app bar item the page belongs to, or on an endpoint's page the system's name. */
  tab: React.ReactNode;
  title: React.ReactNode;
  back?: { href: string; label: string };
  count?: React.ReactNode;
  /** The primary button goes last. */
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  /** Only the logs page grows past `page`, to 1920px. */
  wide?: boolean;
  /** A page that saves: below 720px its actions dock to the bottom edge of the screen. */
  dock?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <main
      data-slot="page"
      data-wide-page={wide || undefined}
      className={cn(
        "mx-auto my-space-8 flex w-full max-w-page flex-col items-start px-space-6 phone:my-space-4 phone:px-space-2",
        wide && "max-w-[1920px]",
        dock &&
          actions &&
          "phone:pb-[61px] phone:has-[[data-dock]>[data-size=default]:not([data-variant=primary])]:pb-[113px]",
      )}
    >
      <Tab size="page">{tab}</Tab>
      <div
        data-slot="page-card"
        className="w-full rounded-card rounded-tl-none border border-solid border-edge bg-card px-[18px] pb-[18px] text-ink phone:px-space-3 phone:pb-space-3"
      >
        <div
          data-slot="page-head"
          className="sticky top-0 z-20 mb-space-4 flex flex-wrap items-end gap-x-space-3 gap-y-space-2 border-0 border-b-2 border-solid border-red bg-card pt-space-4 pb-space-2 phone:static"
        >
          {back && (
            <Button asChild size="sm">
              <Link href={back.href}>
                <ArrowLeft aria-hidden="true" />
                {back.label}
              </Link>
            </Button>
          )}
          <h1 className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-space-3 gap-y-space-2 font-mono text-page-title [overflow-wrap:anywhere] text-ink [&>*]:tracking-normal">
            {title}
            {count != null && <span className="font-mono text-button text-ink-muted">{count}</span>}
          </h1>
          {actions && (
            <div
              data-slot="page-actions"
              data-dock={dock || undefined}
              className={cn(
                "ml-auto flex items-center gap-space-2 phone:ml-0 phone:w-full phone:flex-wrap",
                dock &&
                  "phone:fixed phone:inset-x-0 phone:bottom-0 phone:z-30 phone:m-0 phone:border-0 phone:border-t phone:border-solid phone:border-edge phone:bg-card phone:px-space-4 phone:py-space-2 phone:[&>[data-variant=primary]]:flex-1 phone:[&>[data-size=default]:not([data-variant=primary])]:basis-full",
              )}
            >
              {actions}
            </div>
          )}
        </div>
        {meta && (
          <p className="mt-[calc(var(--space-1)-var(--space-4))] mb-space-4 font-mono text-label leading-[var(--line)] text-ink-muted">
            {meta}
          </p>
        )}
        {children}
      </div>
    </main>
  );
}
