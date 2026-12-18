"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/", label: "Profiles", section: "/profiles" },
  { href: "/global-mocks", label: "Global mocks" },
  { href: "/catalog", label: "Catalog" },
  { href: "/logs", label: "Logs" },
  { href: "/environment", label: "Environment" },
] as const;

function isUnder(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isCurrentPage(pathname: string, page: (typeof PAGES)[number]) {
  if (page.href === "/") return pathname === "/" || ("section" in page && isUnder(pathname, page.section));
  return isUnder(pathname, page.href);
}

export function AppBarNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label="Main"
      className="flex min-w-0 items-stretch gap-space-4 overflow-x-auto [scrollbar-width:none]"
    >
      {PAGES.map((page) => (
        <Link
          key={page.href}
          href={page.href}
          aria-current={isCurrentPage(pathname, page) ? "page" : undefined}
          className="-mb-px flex items-center border-0 border-b-2 border-solid border-transparent pt-0.5 font-mono text-button whitespace-nowrap text-ink-muted no-underline transition-colors hover:text-ink hover:no-underline aria-[current=page]:border-red aria-[current=page]:font-semibold aria-[current=page]:text-ink"
        >
          {page.label}
        </Link>
      ))}
    </nav>
  );
}
