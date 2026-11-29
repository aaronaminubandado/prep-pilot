"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { SearchIcon, UsersIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { BusyLabel } from "@/components/busy-label";
import { Callout } from "@/components/callout";
import { EmptyState } from "@/components/empty-state";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { RosterStudent } from "@/lib/schemas";

type SkippedLine = { line: string; reason: string };

export function RosterPanel({
  courseId,
  roster,
}: {
  courseId: string;
  roster: RosterStudent[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [skipped, setSkipped] = useState<SkippedLine[]>([]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q),
    );
  }, [roster, search]);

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
        skipped?: SkippedLine[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? "Could not add students");
        return;
      }
      const addedCount = json.added?.length ?? 0;
      const skippedList = json.skipped ?? [];
      setSkipped(skippedList);

      if (skippedList.length > 0) {
        setText(skippedList.map((item) => item.line).join("\n"));
        toast.warning(
          `Added ${addedCount}, skipped ${skippedList.length}. Review the highlighted lines below.`,
        );
      } else {
        setText("");
        toast.success(
          `Added ${addedCount} student${addedCount === 1 ? "" : "s"}`,
        );
      }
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
        <>
          {roster.length > 6 ? (
            <div className="border-border border-b px-4 py-2.5 sm:px-5">
              <div className="relative">
                <SearchIcon
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name, ID, or email…"
                  aria-label="Filter roster"
                  className="h-8 pl-8 text-[13px]"
                />
              </div>
            </div>
          ) : null}
          {filteredRoster.length === 0 ? (
            <p className="text-muted-foreground px-4 py-6 text-center text-[13px] sm:px-5">
              No students match “{search}”.
            </p>
          ) : (
            <ul className="divide-border max-h-[330px] divide-y overflow-auto">
              {filteredRoster.map((student) => (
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
        </>
      )}

      <form
        className="border-border space-y-3 border-t p-4 sm:p-5"
        onSubmit={onSubmit}
      >
        {skipped.length > 0 ? (
          <Callout
            tone="warning"
            title={`${skipped.length} line${skipped.length === 1 ? "" : "s"} skipped`}
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2"
                aria-label="Dismiss skipped lines"
                onClick={() => setSkipped([])}
              >
                <XIcon className="size-3.5" aria-hidden />
              </Button>
            }
          >
            <ul className="mt-1 space-y-1.5 text-xs">
              {skipped.map((item, idx) => (
                <li key={`${item.line}-${idx}`}>
                  <code className="bg-card/80 rounded px-1 py-0.5 font-mono">
                    {item.line}
                  </code>{" "}
                  — {item.reason}
                </li>
              ))}
            </ul>
          </Callout>
        ) : null}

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
