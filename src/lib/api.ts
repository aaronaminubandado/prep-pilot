import { NextResponse } from "next/server";
import type { z } from "zod";
import { ApiError } from "@/lib/schemas";

export function jsonError(message: string, status: number) {
  const body: ApiError = { error: message };
  return NextResponse.json(body, { status });
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { error: jsonError("Request body must be JSON", 400) };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid request";
    return { error: jsonError(message, 400) };
  }
  return { data: result.data };
}

export function isDataMock(): boolean {
  return process.env.DATA_MOCK === "1";
}
