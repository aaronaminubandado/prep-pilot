"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { BusyLabel } from "@/components/busy-label";
import { EmptyState } from "@/components/empty-state";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { RosterStudent } from "@/lib/schemas";

export function RosterPanel({
  courseId,
  roster,
}: {
  courseId: string;
  roster: RosterStudent[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${courseId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = (await res.json()) as {
        added?: unknown[];
        skipped?: { line: string; reason: string }[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Could not add students");
        return;
      }
      toast.success(
        `Added ${json.added?.length ?? 0}, skipped ${json.skipped?.length ?? 0}`,
      );
      setText("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Roster"
      description={`${roster.length} student${roster.length === 1 ? "" : "s"}`}
      headingLevel={2}
      flush
    >
      {roster.length === 0 ? (
        <div className="p-4 sm:p-5">
          <EmptyState
            icon={<UsersIcon />}
            title="No students yet"
            hint="Paste your class list below. Students use their ID to open a quiz."
          />
        </div>
      ) : (
        <ul className="divide-border max-h-80 divide-y overflow-auto">
          {roster.map((student) => (
            <li
              key={student.id}
              className="flex items-center gap-3 px-4 py-2.5 sm:px-5"
            >
              <Avatar name={student.name} />
              <div className="min-w-0 flex-1">
                <p className="text-foreground truncate font-medium">
                  {student.name}
                </p>
                <p className="text-muted-foreground truncate text-[13px]">
                  {student.email}
                </p>
              </div>
              <span className="text-muted-foreground shrink-0 font-mono text-xs">
                {student.studentCode}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        className="border-border space-y-3 border-t p-4 sm:p-5"
        onSubmit={onSubmit}
      >
        <div className="space-y-1.5">
          <Label htmlFor="roster-text">Add students</Label>
          <Textarea
            id="roster-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"S1025, Ada Lovelace, ada@students.example.edu"}
            className="min-h-24 font-mono md:text-[13px]"
            aria-describedby="roster-hint"
            required
          />
          <p id="roster-hint" className="field-hint">
            One student per line: ID, name, email.
          </p>
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          <BusyLabel busy={busy} idle="Add students" busyText="Adding…" />
        </Button>
      </form>
    </Panel>
  );
}
