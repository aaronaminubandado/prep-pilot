import { Skeleton } from "@/components/ui/skeleton";

// Required, not decoration: this app has Cache Components on, so a page that
// reads data or route params fails to build unless a Suspense boundary sits
// above it. This file provides that boundary for every page. A route folder
// can add its own loading.tsx for a closer-fitting placeholder.
export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 p-8">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </main>
  );
}
