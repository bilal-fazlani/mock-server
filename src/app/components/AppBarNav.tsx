"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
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
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const left = current.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + current.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollLeft = left - (nav.clientWidth - current.offsetWidth) / 2;
    }
  }, [pathname]);
  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className="flex min-w-0 items-stretch gap-space-4 overflow-x-auto [scrollbar-width:none] phone:order-1 phone:-mx-space-4 phone:min-h-[41px] phone:flex-[0_0_calc(100%+2*var(--space-4))] phone:gap-5 phone:border-0 phone:border-t phone:border-solid phone:border-rule phone:px-space-4"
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
