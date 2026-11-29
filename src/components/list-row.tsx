import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A row in a panel list. Rows that open something get a chevron. */
export function ListRow({
  href,
  leading,
  children,
  trailing,
  className,
  onClick,
  selected,
}: {
  href?: string;
  leading?: ReactNode;
  children: ReactNode;
  trailing?: ReactNode;
  className?: string;
  onClick?: () => void;
  selected?: boolean;
}) {
  const interactive = Boolean(href || onClick);
  const content = (
    <>
      {leading ? <div className="shrink-0">{leading}</div> : null}
      <div className="min-w-0 flex-1">{children}</div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
      {interactive ? (
        <ChevronRightIcon
          className="text-muted-foreground size-4 shrink-0"
          aria-hidden
        />
      ) : null}
    </>
  );

  const classes = cn("list-row", className);

  if (href) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        data-selected={selected ? "true" : undefined}
        className={classes}
      >
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
}
