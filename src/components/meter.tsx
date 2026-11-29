import type { ReactNode } from "react";
import { toneSolid, type Tone } from "@/components/status-chip";
import { cn } from "@/lib/utils";

/**
 * A labelled bar for "value of total". The counts are always printed, so the
 * bar never stands in for a number.
 */
export function Meter({
  label,
  value,
  total,
  unit,
  tone = "info",
  className,
}: {
  label: ReactNode;
  value: number;
  total: number;
  /** Printed after the counts, e.g. "students". */
  unit?: string;
  tone?: Tone;
  className?: string;
}) {
  const width = total > 0 ? Math.min(100, (value / total) * 100) : 0;

  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-foreground min-w-0 text-sm font-medium first-letter:uppercase">
          {label}
        </span>
        <span className="text-muted-foreground shrink-0 text-[13px] tabular-nums">
          <span className="text-foreground font-semibold">{value}</span> of{" "}
          {total}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <div
        className="bg-secondary mt-2 h-2 overflow-hidden rounded-full"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        aria-valuetext={`${value} of ${total}${unit ? ` ${unit}` : ""}`}
      >
        <div
          className={cn("h-full rounded-full", toneSolid[tone])}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
