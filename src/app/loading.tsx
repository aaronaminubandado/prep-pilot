import { PageFallback } from "@/components/page-fallback";

// Required: Cache Components needs a Suspense boundary above data pages.
export default function Loading() {
  return <PageFallback />;
}
