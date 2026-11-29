import type { ReactNode } from "react";
import Link from "next/link";
import { AccountChip } from "@/components/account-chip";
import { PrepPilotWordmark } from "@/components/mark";
import { cn } from "@/lib/utils";

/**
 * The frame every screen sits in: top bar, an optional white header band,
 * then the page on the canvas. Student screens get a quiet bar with only the
 * wordmark and a narrow column.
 */
export function AppShell({
  children,
  header,
  student = false,
  className,
}: {
  children: ReactNode;
  /** Usually a PageHeader. Rendered full width under the top bar. */
  header?: ReactNode;
  student?: boolean;
  className?: string;
}) {
  return (
    <div className="bg-background flex min-h-full flex-1 flex-col">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      {student ? (
        <header className="border-border bg-card border-b print:hidden">
          <div className="container-app flex h-14 items-center">
            <PrepPilotWordmark />
          </div>
        </header>
      ) : (
        <header className="topbar print:hidden">
          <div className="container-app flex h-14 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-5">
              <Link
                href="/"
                className="shrink-0 rounded-md"
                aria-label="Prep Pilot home"
              >
                <PrepPilotWordmark inverse />
              </Link>
              <nav aria-label="Primary">
                <Link href="/" className="topbar-link" data-active="true">
                  Courses
                </Link>
              </nav>
            </div>
            <AccountChip />
          </div>
        </header>
      )}

      {header ? (
        <div className="border-border bg-card border-b print:hidden">
          <div className="container-app pt-5 sm:pt-6">{header}</div>
        </div>
      ) : null}

      <main
        id="main"
        className={cn(
          "container-app flex-1 py-6 sm:py-8",
          student && "max-w-[680px]",
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}
