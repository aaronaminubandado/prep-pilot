import type { ReactNode } from "react";
import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type CalloutTone = "info" | "warning" | "success";

const toneClass: Record<CalloutTone, string> = {
  info: "border-[#c9dbf8] bg-status-info text-status-info-foreground",
  warning:
    "border-[#f1d999] bg-status-developing text-status-developing-foreground",
  success: "border-[#b9e0ca] bg-status-secure text-status-secure-foreground",
};

const toneIcon: Record<CalloutTone, ReactNode> = {
  info: <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />,
  warning: <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />,
  success: <CircleCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />,
};

/** An inline notice that sits in the page, for things a toast would lose. */
export function Callout({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: CalloutTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("callout", toneClass[tone], className)} role="status">
      {toneIcon[tone]}
      <div className="min-w-0 flex-1">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? (
          <div className={cn("text-foreground/80", title && "mt-0.5")}>
            {children}
          </div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
