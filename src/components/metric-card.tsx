import type { ReactNode } from "react";
import { toneGround, type Tone } from "@/components/status-chip";
import { cn } from "@/lib/utils";

/** One headline number. Pass `total` to print it as "18 of 24". */
export function MetricCard({
  label,
  value,
  total,
  caption,
  icon,
  tone = "info",
  className,
}: {
  label: string;
  value: ReactNode;
  total?: number;
  caption?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div className={cn("metric-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-[13px] font-medium">{label}</p>
        {icon ? (
          <span
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
              toneGround[tone],
            )}
            aria-hidden
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="text-foreground mt-1 text-[26px] leading-8 font-semibold tracking-tight tabular-nums">
        {value}
        {total !== undefined ? (
          <span className="text-muted-foreground ml-1.5 text-sm font-medium tracking-normal">
            of {total}
          </span>
        ) : null}
      </p>
      {caption ? (
        <p className="text-muted-foreground mt-1 text-xs">{caption}</p>
      ) : null}
    </div>
  );
}
