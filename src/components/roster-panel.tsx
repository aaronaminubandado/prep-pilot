"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
    <section className="border-border bg-card rounded-[20px] border p-5">
      <h2 className="mb-1 text-base font-semibold">Roster</h2>
      <p className="text-muted-foreground mb-3 text-[13px]">
        {roster.length} students · paste ID, name, email per line
      </p>
      <ul className="mb-4 max-h-48 space-y-1 overflow-auto text-sm">
        {roster.map((student) => (
          <li key={student.id} className="flex justify-between gap-2">
            <span>{student.name}</span>
            <span className="text-muted-foreground font-mono text-[13px]">
              {student.studentCode}
            </span>
          </li>
        ))}
      </ul>
      <form className="space-y-3" onSubmit={onSubmit}>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"S1025, Ada Lovelace, ada@students.example.edu"}
          className="bg-sunken min-h-24 rounded-xl"
          required
        />
        <Button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Adding…" : "Add students"}
        </Button>
      </form>
    </section>
  );
}
