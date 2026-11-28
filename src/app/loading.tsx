import { PageFallback } from "@/components/page-fallback";

// Required, not decoration: this app has Cache Components on, so a page that
// reads data or route params fails to build unless a Suspense boundary sits
// above it. This file provides that boundary for every page. A route folder
// can add its own loading.tsx for a closer-fitting placeholder.
export default function Loading() {
  return <PageFallback />;
}
