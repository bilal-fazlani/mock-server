import Link from "next/link";
import { ThemeToggle } from "@/app/components/ThemeToggle";
import { BUILD_INFO, gitShaShort } from "@/lib/build-info";
import { parseEnvironmentName } from "@/lib/config";

export default function UiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const environmentName = parseEnvironmentName(process.env.MOCK_ENVIRONMENT_NAME);
  return (
    <>
      <header className="z-10 flex items-center gap-6 border-b border-border bg-card px-6 py-3">
        <div className="flex items-baseline gap-1.5">
          <Link href="/ui" className="text-base font-bold tracking-tight text-foreground hover:no-underline">
            Mock Server
          </Link>
          <span
            className="font-mono text-[0.72rem] text-muted-foreground"
            title={`git ${BUILD_INFO.gitSha}`}
          >
            v{BUILD_INFO.version}
            {gitShaShort !== "unknown" ? ` · ${gitShaShort}` : ""}
          </span>
          {environmentName && (
            <span
              className="ml-1.5 self-center rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-[0.72rem] font-semibold text-[var(--warning-text)]"
              title="Environment name (MOCK_ENVIRONMENT_NAME)"
            >
              {environmentName}
            </span>
          )}
        </div>
        <nav className="flex gap-4 text-sm">
          <Link href="/ui" className="text-muted-foreground hover:text-foreground hover:no-underline">Profiles</Link>
          <Link href="/ui/global-mocks" className="text-muted-foreground hover:text-foreground hover:no-underline">Global mocks</Link>
          <Link href="/ui/catalog" className="text-muted-foreground hover:text-foreground hover:no-underline">Catalog</Link>
          <Link href="/ui/logs" className="text-muted-foreground hover:text-foreground hover:no-underline">Logs</Link>
          <Link href="/ui/environment" className="text-muted-foreground hover:text-foreground hover:no-underline">Environment</Link>
        </nav>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1280px] px-6 pt-7 pb-16 has-[>[data-wide-page]]:max-w-[1920px]">{children}</div>
    </>
  );
}
