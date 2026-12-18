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
  className,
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
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <main data-slot="page" data-wide-page={wide || undefined} className="flex w-full flex-col items-start">
      <Tab size="page">{tab}</Tab>
      <div
        data-slot="page-card"
        className={cn(
          "w-full rounded-card rounded-tl-none border border-solid border-edge bg-card px-[18px] pb-[18px] text-ink",
          className,
        )}
      >
        <div
          data-slot="page-head"
          className="sticky top-0 z-20 mb-space-4 flex flex-wrap items-end gap-x-space-3 gap-y-space-2 border-0 border-b-2 border-solid border-red bg-card pt-space-4 pb-space-2"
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
          {actions && <div className="ml-auto flex items-center gap-space-2">{actions}</div>}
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
