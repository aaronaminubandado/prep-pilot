import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The card every list, table and form sits in. `flush` removes the body
 * padding so rows and tables can run edge to edge.
 */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  flush = false,
  headingLevel = 3,
  id,
}: {
  /** Use 2 when the panel sits directly under the page title. */
  headingLevel?: 2 | 3;
  title?: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
  id?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <section id={id} className={cn("panel", className)}>
      {title || action ? (
        <header className="border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            {title ? <Heading className="panel-title">{title}</Heading> : null}
            {description ? (
              <p className="text-muted-foreground mt-0.5 text-[13px]">
                {description}
              </p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={flush ? undefined : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}
