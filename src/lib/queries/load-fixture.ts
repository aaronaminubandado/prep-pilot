import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { z } from "zod";

export function isDataMock(): boolean {
  return process.env.DATA_MOCK === "1";
}

export async function loadViewFixture<T>(
  fileName: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const path = join(process.cwd(), "fixtures", "views", fileName);
  const raw = JSON.parse(await readFile(path, "utf8")) as unknown;
  return schema.parse(raw);
}

export function notImplemented(name: string): never {
  throw new Error(
    `${name} is not implemented for real data yet. Set DATA_MOCK=1 or wait for the real query.`,
  );
}
