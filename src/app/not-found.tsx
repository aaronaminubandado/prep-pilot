import Link from "next/link";
import { SearchXIcon } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export default function NotFound() {
  return (
    <AppShell>
      <div className="panel mx-auto max-w-lg p-6 text-center sm:p-8">
        <span
          className="bg-secondary text-muted-foreground inline-flex size-10 items-center justify-center rounded-lg"
          aria-hidden
        >
          <SearchXIcon className="size-5" />
        </span>
        <h1 className="section-title mt-4">Page not found</h1>
        <p className="text-muted-foreground mt-1">
          This address does not match a course, lesson or quiz.
        </p>
        <div className="mt-6">
          <Link href="/" className="btn-primary">
            Back to courses
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
