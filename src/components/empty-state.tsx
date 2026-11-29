import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  hint,
  action,
  icon,
  className,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("empty-state", className)}>
      {icon ? (
        <span
          className="bg-card border-border text-muted-foreground mb-3 inline-flex size-10 items-center justify-center rounded-lg border [&_svg]:size-5"
          aria-hidden
        >
          {icon}
        </span>
      ) : null}
      <p className="text-foreground text-sm font-medium">{title}</p>
      {hint ? (
        <p className="text-muted-foreground mt-1 max-w-sm text-[13px]">
          {hint}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
