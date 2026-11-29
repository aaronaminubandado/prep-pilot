"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  CloudUploadIcon,
  FileTextIcon,
  Loader2Icon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { BusyLabel } from "@/components/busy-label";
import { Callout } from "@/components/callout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const SAMPLE_LESSON = {
  title: "Introduction to Sorting Algorithms",
  objectives: [
    "Explain how bubble sort rearranges an array with neighbour swaps",
    "Explain how selection sort grows a sorted prefix",
    "Trace insertion sort as it shifts items to make room",
    "Compare algorithm efficiency using comparison counts and Big-O language",
  ].join("\n"),
  text: [
    "What sorting means",
    "Sorting means rearranging the items of a list so that they follow an order, for example from smallest to largest. Sorted data is easier to search and to present. In this lesson every list is stored in an array, and we refer to an item by its index, starting at 0.",
    "",
    "Bubble sort",
    "Bubble sort walks through the array from left to right and compares each pair of neighbours. If the left item is larger than the right one, the two are swapped. After one full pass the largest item has bubbled to the end. The pass is repeated until no swaps are needed. Because it uses nested loops, bubble sort runs in O(n²) time. Swapping uses a temporary variable.",
    "",
    "Selection sort",
    "Selection sort finds the smallest item in the unsorted part of the array and swaps it with the first unsorted item. The sorted part grows by one item on every pass. The outer loop marks the position to fill; the inner loop searches for the smallest remaining item.",
    "",
    "Insertion sort",
    "Insertion sort builds a sorted prefix. On each step it takes the next unsorted item and shifts larger items one place to the right until the correct slot opens, then inserts the item. Stability means equal items keep their original relative order; in-place means little extra memory is used.",
    "",
    "Best case, worst case and Big-O",
    "Different inputs change how many comparisons an algorithm makes. Best case and worst case describe those extremes. Big-O notation summarises growth: O(n²) means the work grows with the square of the list length. Nested loops are the usual reason a sort is O(n²). Stability and in-place behaviour are also part of choosing an algorithm for a job.",
  ].join("\n"),
};

export function NewLessonForm({
  courseId,
  initialNotes,
  fromLesson,
}: {
  courseId: string;
  initialNotes?: string;
  fromLesson?: string;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [materialTab, setMaterialTab] = useState<"pdf" | "text">("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [showNotes, setShowNotes] = useState(Boolean(initialNotes));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  function acceptFile(candidate: File | null | undefined) {
    if (!candidate) return;
    const isPdf =
      candidate.type === "application/pdf" ||
      candidate.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Only PDF files are supported");
      return;
    }
    setFile(candidate);
    setMaterialTab("pdf");
  }

  function clearFile() {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function loadSample() {
    setTitle(SAMPLE_LESSON.title);
    setObjectives(SAMPLE_LESSON.objectives);
    setText(SAMPLE_LESSON.text);
    clearFile();
    setMaterialTab("text");
    toast.success("Sample lesson loaded");
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedText = text.trim();
    if (materialTab === "pdf" && !file && !trimmedText) {
      toast.error("Upload a PDF file or switch to Paste text");
      return;
    }
    if (materialTab === "text" && !trimmedText && !file) {
      toast.error("Paste lesson text or switch to Upload PDF");
      return;
    }

    const data = new FormData();
    data.set("title", title.trim());
    data.set("objectives", objectives.trim());
    if (materialTab === "pdf" && file) {
      data.set("file", file);
    } else if (trimmedText) {
      data.set("text", trimmedText);
    } else if (file) {
      data.set("file", file);
    }

    setBusy(true);
    setProgress("Extracting and analysing…");
    try {
      const res = await fetch(`/api/courses/${courseId}/lessons`, {
        method: "POST",
        body: data,
      });
      const json = (await res.json()) as { lessonId?: string; error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Could not create lesson");
        return;
      }
      toast.success("Lesson analysed");
      router.push(`/lessons/${json.lessonId}/analysis`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel" aria-busy={busy}>
      <div className="space-y-5 p-4 sm:p-6">
        {showNotes && initialNotes ? (
          <Callout
            tone="info"
            title={
              fromLesson
                ? `Carry-over notes from "${fromLesson}"`
                : "Carry-over notes from previous lesson"
            }
            action={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2"
                aria-label="Dismiss carry-over notes"
                onClick={() => setShowNotes(false)}
              >
                <XIcon className="size-3.5" aria-hidden />
              </Button>
            }
          >
            <p className="mt-1 text-[13px] whitespace-pre-wrap">
              {initialNotes}
            </p>
          </Callout>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="title">Lesson name</Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2.5 text-xs"
            disabled={busy}
            onClick={loadSample}
          >
            <SparklesIcon className="size-3.5" aria-hidden />
            Load sample lesson
          </Button>
        </div>
        <div className="-mt-3 space-y-1.5">
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Loops and iteration"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="objectives">Learning objectives</Label>
          <Textarea
            id="objectives"
            name="objectives"
            value={objectives}
            onChange={(e) => setObjectives(e.target.value)}
            placeholder="Explain how bubble sort works&#10;Compare algorithm efficiency"
            required
            className="min-h-24"
            aria-describedby="objectives-hint"
          />
          <p id="objectives-hint" className="field-hint">
            One per line.
          </p>
        </div>

        <fieldset className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="text-sm leading-none font-medium">
              Material
            </legend>
          </div>
          <Tabs
            value={materialTab}
            onValueChange={(value) =>
              setMaterialTab(value === "text" ? "text" : "pdf")
            }
          >
            <TabsList>
              <TabsTrigger value="pdf">
                Upload PDF{file ? " (ready)" : ""}
              </TabsTrigger>
              <TabsTrigger value="text">Paste text</TabsTrigger>
            </TabsList>

            <TabsContent value="pdf" className="mt-3">
              <div
                className="drop-zone relative"
                data-active={dragActive ? "true" : undefined}
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragActive(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "copy";
                  if (!dragActive) setDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                  setDragActive(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragActive(false);
                  acceptFile(e.dataTransfer.files?.[0]);
                }}
              >
                <label
                  htmlFor="file"
                  className="flex w-full cursor-pointer flex-col items-center"
                >
                  <span
                    className="bg-card border-border text-muted-foreground mb-2 inline-flex size-10 items-center justify-center rounded-lg border"
                    aria-hidden
                  >
                    {file ? (
                      <FileTextIcon className="size-5" />
                    ) : (
                      <CloudUploadIcon className="size-5" />
                    )}
                  </span>
                  <span className="text-foreground text-sm font-medium break-all">
                    {file ? file.name : "Drop a PDF here or click to choose"}
                  </span>
                  <span className="text-muted-foreground mt-1 text-[13px]">
                    {file
                      ? `${Math.max(1, Math.round(file.size / 1024))} KB · Click or drop to replace`
                      : "PDF only"}
                  </span>
                  <Input
                    ref={fileInputRef}
                    id="file"
                    name="file"
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(e) => acceptFile(e.target.files?.[0])}
                  />
                </label>
                {file ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-2 h-7 px-2 text-xs"
                    onClick={clearFile}
                  >
                    <XIcon className="size-3.5" aria-hidden />
                    Remove file
                  </Button>
                ) : null}
              </div>
            </TabsContent>

            <TabsContent value="text" className="mt-3 space-y-1.5">
              <Label htmlFor="text" className="sr-only">
                Paste lesson text
              </Label>
              <Textarea
                id="text"
                name="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="min-h-40"
                placeholder="Paste the lesson material if you are not uploading a PDF"
              />
            </TabsContent>
          </Tabs>
        </fieldset>
      </div>

      <div className="border-border bg-sunken flex flex-col-reverse gap-3 rounded-b-xl border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p
          className="text-muted-foreground flex min-h-5 items-center gap-2 text-[13px]"
          role="status"
        >
          {progress ? (
            <>
              <Loader2Icon className="size-4 animate-spin" aria-hidden />
              {progress} This can take a minute or two.
            </>
          ) : null}
        </p>
        <div className="flex gap-2">
          <Link
            href={`/courses/${courseId}`}
            className="btn-secondary flex-1 sm:flex-none"
            aria-disabled={busy}
          >
            Cancel
          </Link>
          <Button type="submit" disabled={busy} className="flex-1 sm:flex-none">
            <BusyLabel
              busy={busy}
              idle="Create and analyse"
              busyText="Working…"
            />
          </Button>
        </div>
      </div>
    </form>
  );
}
