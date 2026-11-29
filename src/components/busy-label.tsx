import { Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";

export function BusyLabel({
  busy,
  idle,
  busyText,
  className,
}: {
  busy: boolean;
  idle: string;
  busyText?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {busy ? (
        <Loader2Icon className="size-4 animate-spin" aria-hidden />
      ) : null}
      {busy ? (busyText ?? idle) : idle}
    </span>
  );
}
