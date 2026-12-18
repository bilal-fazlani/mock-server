import Link from "next/link";
import { Mark } from "@/app/components/Mark";
import { AppBarNav } from "@/app/components/AppBarNav";
import { DocsButton } from "@/app/components/DocsLink";
import { ThemeToggle } from "@/app/components/ThemeToggle";
import { Tab } from "@/app/components/ui/tab";

export function AppBar({
  version,
  commit,
  environmentName,
}: {
  version: string;
  commit: string;
  environmentName?: string | null;
}) {
  return (
    <header className="flex min-h-[49px] items-stretch gap-space-6 border-0 border-b border-solid border-edge bg-card px-space-6 font-mono phone:flex-wrap phone:gap-x-space-3 phone:gap-y-0 phone:px-space-4">
      <Link href="/" className="flex items-center gap-space-2 text-ink no-underline hover:text-ink hover:no-underline phone:min-h-12">
        <Mark />
        <span className="font-mono text-wordmark whitespace-nowrap text-ink">mock-server/</span>
      </Link>
      <span
        className="-ml-[calc(var(--space-6)-var(--space-2))] self-center font-mono text-label leading-none text-ink-muted phone:-ml-[calc(var(--space-3)-var(--space-2))] max-[380px]:hidden"
        title={`git ${commit}`}
      >
        v{version}
      </span>
      {environmentName && (
        <Tab
          className="-ml-[calc(var(--space-6)-var(--space-3))] self-end phone:ml-0"
          title="Environment name (MOCK_ENVIRONMENT_NAME)"
        >
          {environmentName}
        </Tab>
      )}
      <AppBarNav />
      <div className="ml-auto flex items-center gap-space-2 phone:gap-0">
        <DocsButton />
        <ThemeToggle />
      </div>
    </header>
  );
}
