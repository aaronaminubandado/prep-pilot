import { AppShell } from "@/components/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

/** Deterministic Suspense fallback for live data pages (no Date/crypto). */
export function PageFallback({ student = false }: { student?: boolean }) {
  if (student) {
    return (
      <AppShell student>
        <div className="panel space-y-4 p-5 sm:p-8" aria-busy="true">
          <span className="sr-only">Loading…</span>
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      header={
        <div className="space-y-3 pb-5 sm:pb-6">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      }
    >
      <div className="page-section" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <div className="metric-grid">
          <Skeleton className="h-[104px] w-full rounded-xl" />
          <Skeleton className="h-[104px] w-full rounded-xl" />
          <Skeleton className="h-[104px] w-full rounded-xl" />
          <Skeleton className="h-[104px] w-full rounded-xl" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </AppShell>
  );
}
