import { Skeleton } from "@/components/ui/skeleton";

/** Deterministic Suspense fallback for live data pages (no Date/crypto). */
export function PageFallback() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 p-8">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </main>
  );
}
