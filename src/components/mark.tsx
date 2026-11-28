import { cn } from "@/lib/utils";

export function PrepPilotMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "bg-brand-soft inline-flex size-7 shrink-0 items-center justify-center rounded-full",
        className,
      )}
      aria-hidden
    >
      <span className="bg-primary size-3.5 rotate-45" />
    </span>
  );
}

export function PrepPilotWordmark({
  withMark = true,
  className,
}: {
  withMark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {withMark ? <PrepPilotMark /> : null}
      <span className="text-foreground text-base font-semibold">
        Prep Pilot
      </span>
    </span>
  );
}
