"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import type {
  ConceptStat,
  DifficultyComparison,
  PrePostChange,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

type TooltipEntry = {
  payload?: Record<string, unknown>;
};

function shortLabel(text: string, max = 24): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function ConceptMasteryChart({ stats }: { stats: ConceptStat[] }) {
  if (stats.length === 0) return null;

  const data = stats.map((s) => ({
    name: shortLabel(s.conceptName, 22),
    fullName: s.conceptName,
    secure: s.secure,
    developing: s.developing,
    gap: s.gap,
    answered: s.answered,
  }));

  const height = Math.max(190, data.length * 46 + 40);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="bg-status-secure-solid size-2.5 rounded-sm"
            aria-hidden
          />
          Secure
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="bg-status-developing-solid size-2.5 rounded-sm"
            aria-hidden
          />
          Developing
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="bg-status-gap-solid size-2.5 rounded-sm"
            aria-hidden
          />
          Gap
        </span>
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 520, height }}
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            barSize={20}
          >
            <CartesianGrid
              stroke="var(--border)"
              horizontal={false}
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={136}
              tick={{ fill: "var(--foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--sunken)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = (payload[0] as TooltipEntry)?.payload as
                  (typeof data)[number] | undefined;
                if (!row) return null;
                return (
                  <div className="border-border bg-card rounded-lg border px-3 py-2 text-xs shadow-md">
                    <p className="text-foreground font-semibold">
                      {row.fullName}
                    </p>
                    <p className="text-status-secure-foreground mt-1 tabular-nums">
                      Secure: {row.secure} of {row.answered}
                    </p>
                    <p className="text-status-developing-foreground tabular-nums">
                      Developing: {row.developing} of {row.answered}
                    </p>
                    <p className="text-status-gap-foreground tabular-nums">
                      Gap: {row.gap} of {row.answered}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="secure"
              stackId="a"
              fill="var(--status-secure-solid)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="developing"
              stackId="a"
              fill="var(--status-developing-solid)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="gap"
              stackId="a"
              fill="var(--status-gap-solid)"
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const VERDICT_LABEL: Record<DifficultyComparison["verdict"], string> = {
  confirmed: "Confirmed",
  missed: "Missed",
  overestimated: "Overestimated",
};

type ComparisonRow = { name: string; detail: string };

/** Objective name, with "3 of 4 wrong · Missed" under it. */
function ComparisonTick({
  x,
  y,
  payload,
  rows,
}: {
  x: number | string;
  y: number | string;
  payload: { value: string };
  rows: ComparisonRow[];
}) {
  const detail = rows.find((row) => row.name === payload.value)?.detail ?? "";
  return (
    <g transform={`translate(${x},${y})`}>
      <text textAnchor="end" dy={-3} fill="var(--foreground)" fontSize={12}>
        {payload.value}
      </text>
      <text
        textAnchor="end"
        dy={11}
        fill="var(--muted-foreground)"
        fontSize={11}
        className="tabular-nums"
      >
        {detail}
      </text>
    </g>
  );
}

export function DifficultyComparisonChart({
  comparisons,
}: {
  comparisons: DifficultyComparison[];
}) {
  if (comparisons.length === 0) return null;

  const data = comparisons.map((c) => ({
    name: shortLabel(c.predicted.conceptName, 32),
    fullName: c.predicted.conceptName,
    detail: `${c.actual.wrong} of ${c.actual.total} wrong · ${VERDICT_LABEL[c.verdict]}`,
    predictedPct: Math.round(c.predicted.score * 100),
    actualPct: Math.round(c.actual.wrongRate * 100),
    wrong: c.actual.wrong,
    total: c.actual.total,
    verdict: c.verdict,
    predictedBucket: c.predicted.bucket,
    actualBucket: c.actual.bucket,
  }));

  const height = Math.max(210, data.length * 56 + 40);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="bg-primary size-2.5 rounded-sm" aria-hidden />
          Predicted difficulty (%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="bg-status-gap-solid size-2.5 rounded-sm"
            aria-hidden
          />
          Actual wrong answers (%)
        </span>
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 520, height }}
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            barGap={4}
            barSize={12}
          >
            <CartesianGrid
              stroke="var(--border)"
              horizontal={false}
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={200}
              tick={(props) => <ComparisonTick {...props} rows={data} />}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--sunken)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = (payload[0] as TooltipEntry)?.payload as
                  (typeof data)[number] | undefined;
                if (!row) return null;
                return (
                  <div className="border-border bg-card rounded-lg border px-3 py-2 text-xs shadow-md">
                    <p className="text-foreground font-semibold">
                      {row.fullName}
                    </p>
                    <p className="text-primary mt-1 tabular-nums">
                      Predicted: {row.predictedPct}% ({row.predictedBucket})
                    </p>
                    <p className="text-status-gap-foreground tabular-nums">
                      Actual wrong: {row.wrong} of {row.total} ({row.actualPct}
                      %, {row.actualBucket})
                    </p>
                    <p className="text-muted-foreground mt-1 capitalize">
                      Verdict: {row.verdict}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="predictedPct"
              fill="var(--chart-1)"
              radius={[0, 4, 4, 0]}
            />
            <Bar
              dataKey="actualPct"
              fill="var(--chart-4)"
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

type ShiftDirection = "reduced" | "increased" | "unchanged";

/** How the post-quiz bar is coloured, and what it is called. */
const SHIFT: Record<
  ShiftDirection,
  { label: string; fill: string; swatch: string; text: string }
> = {
  reduced: {
    label: "Gaps reduced",
    fill: "var(--status-secure-solid)",
    swatch: "bg-status-secure-solid",
    text: "text-status-secure-foreground",
  },
  increased: {
    label: "Gaps increased",
    fill: "var(--status-gap-solid)",
    swatch: "bg-status-gap-solid",
    text: "text-status-gap-foreground",
  },
  unchanged: {
    label: "No change",
    fill: "var(--status-low-solid)",
    swatch: "bg-status-low-solid",
    text: "text-muted-foreground",
  },
};

type ShiftRow = {
  name: string;
  line2: string;
  direction: ShiftDirection;
};

/** Prerequisite name, then "1 of 2 → 2 of 2", then the direction. */
function ShiftTick({
  x,
  y,
  payload,
  rows,
}: {
  x: number | string;
  y: number | string;
  payload: { value: string };
  rows: ShiftRow[];
}) {
  const row = rows.find((item) => item.name === payload.value);
  return (
    <g transform={`translate(${x},${y})`}>
      <text textAnchor="end" dy={-10} fill="var(--foreground)" fontSize={12}>
        {payload.value}
      </text>
      <text
        textAnchor="end"
        dy={4}
        fill="var(--muted-foreground)"
        fontSize={11}
        className="tabular-nums"
      >
        {row?.line2}
      </text>
      {row ? (
        <text
          textAnchor="end"
          dy={18}
          fontSize={11}
          fontWeight={600}
          className={SHIFT[row.direction].text}
          fill="currentColor"
        >
          {SHIFT[row.direction].label}
        </text>
      ) : null}
    </g>
  );
}

export function PrePostShiftChart({ changes }: { changes: PrePostChange[] }) {
  if (changes.length === 0) return null;

  const data = changes.map((item) => {
    const preRate =
      item.pre.answered > 0 ? item.pre.gap / item.pre.answered : 0;
    const postRate =
      item.post.answered > 0 ? item.post.gap / item.post.answered : 0;
    const direction: ShiftDirection =
      postRate > preRate
        ? "increased"
        : postRate < preRate
          ? "reduced"
          : "unchanged";
    return {
      name: shortLabel(item.conceptName, 20),
      fullName: item.conceptName,
      line2: `${item.pre.gap} of ${item.pre.answered} → ${item.post.gap} of ${item.post.answered}`,
      prePct: Math.round(preRate * 100),
      postPct: Math.round(postRate * 100),
      direction,
      preGap: item.pre.gap,
      preAnswered: item.pre.answered,
      postGap: item.post.gap,
      postAnswered: item.post.answered,
    };
  });

  const height = Math.max(190, data.length * 68 + 40);
  const directions = (["reduced", "increased", "unchanged"] as const).filter(
    (direction) => data.some((row) => row.direction === direction),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="bg-status-low-solid size-2.5 rounded-sm"
            aria-hidden
          />
          Pre-quiz gap rate (%)
        </span>
        {directions.map((direction) => (
          <span key={direction} className="inline-flex items-center gap-1.5">
            <span
              className={cn("size-2.5 rounded-sm", SHIFT[direction].swatch)}
              aria-hidden
            />
            Post-quiz: {SHIFT[direction].label.toLowerCase()}
          </span>
        ))}
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 480, height }}
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            barGap={4}
            barSize={12}
          >
            <CartesianGrid
              stroke="var(--border)"
              horizontal={false}
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tick={(props) => <ShiftTick {...props} rows={data} />}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--sunken)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = (payload[0] as TooltipEntry)?.payload as
                  (typeof data)[number] | undefined;
                if (!row) return null;
                const delta = row.postPct - row.prePct;
                return (
                  <div className="border-border bg-card rounded-lg border px-3 py-2 text-xs shadow-md">
                    <p className="text-foreground font-semibold">
                      {row.fullName}
                    </p>
                    <p className="text-muted-foreground mt-1 tabular-nums">
                      Pre-quiz gaps: {row.preGap} of {row.preAnswered} (
                      {row.prePct}%)
                    </p>
                    <p
                      className={cn("tabular-nums", SHIFT[row.direction].text)}
                    >
                      Post-quiz gaps: {row.postGap} of {row.postAnswered} (
                      {row.postPct}%)
                    </p>
                    <p className="text-foreground mt-1 font-medium tabular-nums">
                      Shift: {delta > 0 ? `+${delta}` : delta} percentage points
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="prePct"
              fill="var(--status-low-solid)"
              radius={[0, 4, 4, 0]}
            />
            <Bar
              dataKey="postPct"
              radius={[0, 4, 4, 0]}
              shape={(props: BarShapeProps) => {
                const { x, y, width, height, radius } = props;
                const row = props.payload as (typeof data)[number] | undefined;
                return (
                  <Rectangle
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    radius={radius}
                    fill={SHIFT[row?.direction ?? "unchanged"].fill}
                  />
                );
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
