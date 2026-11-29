"use client";

import { useState } from "react";
import { toneSolid } from "@/components/status-chip";
import type { Misconception } from "@/lib/schemas";
import { cn } from "@/lib/utils";

/** How many misconceptions show before "Show all". */
const PREVIEW = 5;

/**
 * Ranked wrong options, most chosen first. Each row carries its counts
 * ("2 of 2 chose this") next to the bar. The question text is hidden behind a
 * one-line teaser so that several misconceptions on one screen stay scannable.
 */
export function MisconceptionList({ items }: { items: Misconception[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? items : items.slice(0, PREVIEW);
  // Bars are scaled to the largest count, so the top row is the longest bar.
  const largest = Math.max(1, ...items.map((item) => item.count));

  return (
    <div>
      <ol className="divide-border divide-y">
        {visible.map((item, index) => (
          <li
            key={`${item.questionId}-${item.label}`}
            className="flex gap-3 py-3.5 first:pt-0 last:pb-0"
          >
            <span className="text-muted-foreground mt-0.5 w-5 shrink-0 text-right text-[13px] tabular-nums">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground text-xs">
                {item.conceptName}
              </p>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-foreground min-w-0 font-medium first-letter:uppercase">
                  {item.label}
                </p>
                <p className="text-muted-foreground shrink-0 text-[13px] tabular-nums">
                  <span className="text-foreground font-semibold">
                    {item.count}
                  </span>{" "}
                  of {item.answered} chose this
                </p>
              </div>
              <div
                className="bg-secondary mt-2 h-1.5 overflow-hidden rounded-full"
                aria-hidden
              >
                <div
                  className={cn("h-full rounded-full", toneSolid.developing)}
                  style={{ width: `${(item.count / largest) * 100}%` }}
                />
              </div>
              <QuestionText prompt={item.questionPrompt} />
            </div>
          </li>
        ))}
      </ol>

      {items.length > PREVIEW ? (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="text-primary mt-4 text-sm font-medium hover:underline"
        >
          {showAll ? `Show top ${PREVIEW} only` : `Show all ${items.length}`}
        </button>
      ) : null}
    </div>
  );
}

function QuestionText({ prompt }: { prompt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setOpen((value) => !value)}
      aria-expanded={open}
      className={cn(
        "text-muted-foreground hover:text-foreground mt-1.5 block w-full text-left text-[13px]",
        !open && "truncate",
      )}
    >
      {prompt}
    </button>
  );
}
