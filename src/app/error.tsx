"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlertIcon } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? String((error as Error & { digest?: string }).digest ?? "")
      : "";

  return (
    <AppShell>
      <div className="panel mx-auto max-w-lg p-6 text-center sm:p-8">
        <span
          className="bg-status-gap text-status-gap-foreground inline-flex size-10 items-center justify-center rounded-lg"
          aria-hidden
        >
          <TriangleAlertIcon className="size-5" />
        </span>
        <h1 className="section-title mt-4">This page could not load</h1>
        <p className="text-muted-foreground mt-1">
          The course, lesson or quiz may not exist, or the data could not be
          reached.
        </p>
        {digest ? (
          <p className="text-muted-foreground mt-2 font-mono text-xs">
            Reference: {digest}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn-secondary">
            Back to courses
          </Link>
          <Button type="button" onClick={() => retry()}>
            Try again
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
