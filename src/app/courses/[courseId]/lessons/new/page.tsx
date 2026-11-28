import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { NewLessonForm } from "@/components/new-lesson-form";
import { PageFallback } from "@/components/page-fallback";

export default function NewLessonPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <NewLessonBody params={params} />
    </Suspense>
  );
}

async function NewLessonBody({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  await connection();
  const { courseId } = await params;

  return (
    <AppShell section="New lesson">
      <div className="mb-5">
        <p className="text-muted-foreground text-[13px]">Upload material</p>
        <h1 className="text-[28px] font-semibold">New lesson</h1>
      </div>
      <NewLessonForm courseId={courseId} />
    </AppShell>
  );
}
