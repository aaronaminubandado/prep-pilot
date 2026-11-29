"use client";

import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type NoteCard = {
  conceptName: string;
  likelyCause: string;
  change: string;
  /** The count behind this note, e.g. "28 of 40 answers wrong". */
  evidence: string | null;
};

/**
 * Notes as a deck of cards: one at a time, with Previous / Next and a dot per
 * card. `totalCount` is how many notes existed before the list was cut down.
 */
export function NoteCarousel({
  cards,
  totalCount,
}: {
  cards: NoteCard[];
  totalCount: number;
}) {
  const [index, setIndex] = useState(0);
  if (cards.length === 0) return null;

  // The list can shrink after a refresh, so never point past the end.
  const current = Math.min(index, cards.length - 1);
  const card = cards[current];
  const remaining = cards.length - current - 1;
  const atEnd = remaining === 0;

  return (
    <section
      role="group"
      aria-roledescription="carousel"
      aria-label="Next-lesson notes"
      className="space-y-4"
    >
      {totalCount > cards.length ? (
        <p className="text-muted-foreground text-[13px]">
          The {cards.length} biggest concerns of {totalCount}, most wrong
          answers first.
        </p>
      ) : null}

      <div className="relative pb-3">
        {remaining >= 2 ? (
          <div
            aria-hidden
            className="border-border bg-card absolute inset-x-6 top-3 bottom-0 rounded-xl border"
          />
        ) : null}
        {remaining >= 1 ? (
          <div
            aria-hidden
            className="border-border bg-card absolute inset-x-3 top-1.5 bottom-1.5 rounded-xl border"
          />
        ) : null}
        <div aria-live="polite">
          <article
            aria-label={`Concern ${current + 1} of ${cards.length}`}
            className="border-border bg-card shadow-card relative min-h-60 rounded-xl border p-5"
          >
            <p className="eyebrow">
              Concern {current + 1} of {cards.length}
            </p>
            <h3 className="text-foreground mt-1 text-base font-semibold">
              {card.conceptName}
            </h3>
            {card.evidence ? (
              <p className="text-muted-foreground text-[13px] tabular-nums">
                {card.evidence}
              </p>
            ) : null}
            <p className="eyebrow mt-4">Likely cause</p>
            <p className="text-foreground mt-1">{card.likelyCause}</p>
            <p className="eyebrow mt-4">Change for next time</p>
            <p className="text-muted-foreground mt-1">{card.change}</p>
          </article>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={current === 0}
          onClick={() => setIndex(current - 1)}
        >
          <ChevronLeftIcon aria-hidden />
          Previous
        </Button>

        <div className="flex items-center">
          {cards.map((item, position) => (
            <button
              key={item.conceptName}
              type="button"
              aria-label={`Show concern ${position + 1}: ${item.conceptName}`}
              aria-current={position === current}
              onClick={() => setIndex(position)}
              className="group p-1.5"
            >
              <span
                className={cn(
                  "block size-2 rounded-full transition-colors",
                  position === current
                    ? "bg-primary"
                    : "bg-border group-hover:bg-muted-foreground",
                )}
              />
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant={atEnd ? "outline" : "default"}
          size="sm"
          onClick={() => setIndex(atEnd ? 0 : current + 1)}
        >
          {atEnd ? "Start over" : "Next"}
          {atEnd ? (
            <RotateCcwIcon aria-hidden />
          ) : (
            <ChevronRightIcon aria-hidden />
          )}
        </Button>
      </div>
    </section>
  );
}
