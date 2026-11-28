import { cn } from "@/lib/utils";

type Tone = "secure" | "developing" | "gap" | "low";

const toneClass: Record<Tone, string> = {
  secure: "bg-status-secure text-status-secure-foreground",
  developing: "bg-status-developing text-status-developing-foreground",
  gap: "bg-status-gap text-status-gap-foreground",
  low: "bg-status-low text-status-low-foreground",
};

export function StatusChip({
  label,
  count,
  tone,
  className,
}: {
  label: string;
  count: string;
  tone: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-[13px] font-medium",
        toneClass[tone],
        className,
      )}
    >
      {label} · {count}
    </span>
  );
}

export function masteryTone(band: "secure" | "developing" | "gap"): Tone {
  return band;
}

export function readinessTone(
  group: "needs_support" | "on_track" | "ready_to_extend",
): Tone {
  if (group === "needs_support") return "gap";
  if (group === "on_track") return "developing";
  return "secure";
}

export function difficultyTone(bucket: "low" | "medium" | "high"): Tone {
  if (bucket === "low") return "secure";
  if (bucket === "medium") return "developing";
  return "gap";
}

export function verdictTone(
  verdict: "confirmed" | "missed" | "overestimated",
): Tone {
  if (verdict === "confirmed") return "secure";
  if (verdict === "overestimated") return "developing";
  return "gap";
}

export function severityTone(severity: 1 | 2 | 3 | 0): Tone {
  if (severity <= 1) return "low";
  if (severity === 2) return "developing";
  return "gap";
}
