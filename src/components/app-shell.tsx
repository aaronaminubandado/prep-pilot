import { AccountChip } from "@/components/account-chip";
import { PrepPilotWordmark } from "@/components/mark";
import { cn } from "@/lib/utils";

export function AppShell({
  children,
  section,
  student = false,
  className,
}: {
  children: React.ReactNode;
  section?: string;
  student?: boolean;
  className?: string;
}) {
  return (
    <div className="bg-background min-h-full p-6">
      <div className={cn("app-shell", className)}>
        <header className="mb-4 flex h-10 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <PrepPilotWordmark withMark={!student} />
            {section ? (
              <span className="bg-brand-soft text-brand-press rounded-full px-3 py-1.5 text-[13px] font-medium">
                {section}
              </span>
            ) : null}
          </div>
          {!student ? <AccountChip /> : null}
        </header>
        {children}
      </div>
    </div>
  );
}
