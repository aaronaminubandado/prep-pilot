import { cn } from "@/lib/utils";

/** A blue tile with an amber diamond: the one place the accent appears. */
export function PrepPilotMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "bg-primary inline-flex size-7 shrink-0 items-center justify-center rounded-lg",
        className,
      )}
      aria-hidden
    >
      <span className="bg-highlight size-2.5 rotate-45 rounded-[2px]" />
    </span>
  );
}

export function PrepPilotWordmark({
  withMark = true,
  inverse = false,
  className,
}: {
  withMark?: boolean;
  /** White text, for the navy top bar. */
  inverse?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {withMark ? <PrepPilotMark /> : null}
      <span
        className={cn(
          "text-[15px] font-semibold tracking-tight",
          inverse ? "text-white" : "text-foreground",
        )}
      >
        Prep Pilot
      </span>
    </span>
  );
}
