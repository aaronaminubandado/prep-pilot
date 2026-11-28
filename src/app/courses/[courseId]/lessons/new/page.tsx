import { AppShell } from "@/components/app-shell";
import { NewLessonForm } from "@/components/new-lesson-form";

export default async function NewLessonPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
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
