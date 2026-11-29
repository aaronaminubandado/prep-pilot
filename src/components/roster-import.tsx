"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { BusyLabel } from "@/components/busy-label";
import { Callout } from "@/components/callout";
import { parseRosterText, toRosterText } from "@/components/roster-parse";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type SkippedLine = { line: string; reason: string };

/** A class list is small; anything bigger is probably the wrong file. */
const MAX_FILE_BYTES = 1_000_000;

function hasFiles(event: React.DragEvent): boolean {
  return Array.from(event.dataTransfer.types).includes("Files");
}

/**
 * The "Add students" form: paste from a spreadsheet or type lines, or upload
 * or drop a CSV file. What was understood is listed below the box before
 * anything is saved, with the reason beside every line that cannot be used.
 */
export function RosterImport({
  courseId,
  existingCodes,
}: {
  courseId: string;
  /** IDs already on the roster. */
  existingCodes: string[];
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [skipped, setSkipped] = useState<SkippedLine[]>([]);

  const parsed = useMemo(
    () => parseRosterText(text, existingCodes),
    [text, existingCodes],
  );
  // Lines that need attention come first so they are not lost in a long list.
  const listed = useMemo(
    () => [
      ...parsed.entries.filter((entry) => entry.problem),
      ...parsed.entries.filter((entry) => entry.row),
    ],
    [parsed.entries],
  );
  const ready = parsed.rows.length;
  const attention = parsed.problems.length;

  async function loadFile(file: File) {
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) {
      toast.error(
        "Save the spreadsheet as a CSV file first, then upload that.",
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("That file is too large to be a class list.");
      return;
    }
    const content = await file.text();
    setText((current) =>
      current.trim() ? `${current.trimEnd()}\n${content}` : content,
    );
    setSkipped([]);
    toast.success(`Read ${file.name}. Check the list below, then add.`);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (ready === 0) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${courseId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: toRosterText(parsed.rows) }),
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
      const serverSkipped = json.skipped ?? [];
      setSkipped(serverSkipped);

      // What went in leaves the box; what did not stays there to be fixed.
      const leftover = [
        ...parsed.problems.map((entry) => entry.raw),
        ...serverSkipped.map((item) => item.line),
      ];
      setText(leftover.join("\n"));

      if (leftover.length > 0) {
        toast.warning(
          `Added ${addedCount}. ${leftover.length} line${leftover.length === 1 ? "" : "s"} left in the box to fix.`,
        );
      } else {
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
    <form
      className="border-border space-y-3 border-t p-4 sm:p-5"
      onSubmit={onSubmit}
    >
      {skipped.length > 0 ? (
        <Callout
          tone="warning"
          title={`${skipped.length} line${skipped.length === 1 ? "" : "s"} skipped by the server`}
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
            {skipped.map((item, index) => (
              <li key={`${item.line}-${index}`}>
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
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="roster-text">Add students</Label>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => fileInput.current?.click()}
          >
            <UploadIcon aria-hidden />
            Upload CSV
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            className="sr-only"
            tabIndex={-1}
            aria-label="Upload a CSV file of students"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void loadFile(file);
            }}
          />
        </div>
        <div
          onDragOver={(event) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file) void loadFile(file);
          }}
          className={cn(
            "rounded-lg transition-colors",
            dragging && "bg-status-info ring-primary ring-2",
          )}
        >
          <Textarea
            id="roster-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={"S1025, Ada Lovelace, ada@students.example.edu"}
            className="min-h-24 font-mono md:text-[13px]"
            aria-describedby="roster-hint"
          />
        </div>
        <p id="roster-hint" className="field-hint">
          One student per line: ID, name, email. Paste straight from a
          spreadsheet, or upload or drop a CSV file.
        </p>
      </div>

      {listed.length > 0 ? (
        <div className="space-y-2" aria-live="polite">
          <p className="text-[13px] tabular-nums">
            <span className="text-foreground font-medium">
              {ready} ready to add
            </span>
            {attention > 0 ? (
              <>
                {" · "}
                <span className="text-status-developing-foreground font-medium">
                  {attention} need{attention === 1 ? "s" : ""} attention
                </span>
              </>
            ) : null}
          </p>
          <ul className="border-border divide-border max-h-56 divide-y overflow-auto rounded-lg border">
            {listed.map((entry) => (
              <li
                key={entry.line}
                className={cn(
                  "flex items-start gap-2.5 px-3 py-2 text-[13px]",
                  entry.problem && "bg-status-developing",
                )}
              >
                {entry.row ? (
                  <CircleCheckIcon
                    className="text-status-secure-foreground mt-0.5 size-4 shrink-0"
                    aria-label="Ready"
                  />
                ) : (
                  <CircleAlertIcon
                    className="text-status-developing-foreground mt-0.5 size-4 shrink-0"
                    aria-label="Needs attention"
                  />
                )}
                {entry.row ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-foreground truncate font-medium">
                        {entry.row.name}
                      </p>
                      <p className="text-muted-foreground truncate">
                        {entry.row.email}
                      </p>
                    </div>
                    <span className="text-muted-foreground shrink-0 font-mono text-xs">
                      {entry.row.studentCode}
                    </span>
                  </>
                ) : (
                  <div className="min-w-0 flex-1">
                    <code className="text-foreground font-mono text-xs break-all">
                      {entry.raw}
                    </code>
                    <p className="text-status-developing-foreground font-medium">
                      {entry.problem}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {attention > 0 && ready > 0 ? (
            <p className="field-hint">
              Only the ready rows are added. The others stay in the box so you
              can fix them.
            </p>
          ) : null}
        </div>
      ) : null}

      <Button type="submit" disabled={busy || ready === 0} className="w-full">
        <BusyLabel
          busy={busy}
          idle={
            ready > 0
              ? `Add ${ready} student${ready === 1 ? "" : "s"}`
              : "Add students"
          }
          busyText="Adding…"
        />
      </Button>
    </form>
  );
}
