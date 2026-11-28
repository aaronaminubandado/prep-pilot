import { NextResponse } from "next/server";
import { jsonError, parseJsonBody } from "@/lib/api";
import { z } from "zod";

/** Stretch: group exercises for a readiness or gap group. */
const RequestSchema = z.object({
  group: z.string().min(1),
  conceptIds: z.array(z.string()).min(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  void id;
  const parsed = await parseJsonBody(request, RequestSchema);
  if ("error" in parsed) return parsed.error;

  return NextResponse.json({
    group: parsed.data.group,
    recapExercise:
      "Pair students to trace one nested loop that walks an array and count the inner body runs together.",
    extendExercise:
      "Ask the Ready to extend group to rewrite the trace for a loop whose inner bound shrinks each pass.",
  });
}

export async function GET() {
  return jsonError("Use POST to generate group exercises", 405);
}
