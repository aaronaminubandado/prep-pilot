import { AppShell } from "@/components/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

export function NewLessonFallback() {
  return (
    <AppShell
      header={
        <div className="space-y-3 pb-5 sm:pb-6">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      }
    >
      <div
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
        aria-busy="true"
      >
        <span className="sr-only">Loading…</span>
        <Skeleton className="h-[420px] w-full rounded-xl" />
        <Skeleton className="h-52 w-full rounded-xl" />
      </div>
    </AppShell>
  );
}

export default function Loading() {
  return <NewLessonFallback />;
}
