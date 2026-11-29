import { NextResponse } from "next/server";
import { isDataMock, jsonError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  UpdateFindingRequest,
  type UpdateFindingResponse,
} from "@/lib/schemas";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = await parseJsonBody(request, UpdateFindingRequest);
  if ("error" in parsed) return parsed.error;

  if (isDataMock()) {
    // The stub cannot read the stored status, so a text-only edit reports "open".
    const body: UpdateFindingResponse = {
      id,
      teacherStatus: parsed.data.teacherStatus ?? "open",
    };
    return NextResponse.json(body);
  }

  try {
    const finding = await prisma.finding.update({
      where: { id },
      data: {
        ...(parsed.data.teacherStatus !== undefined
          ? { teacherStatus: parsed.data.teacherStatus }
          : {}),
        ...(parsed.data.explanation !== undefined
          ? { explanation: parsed.data.explanation }
          : {}),
        ...(parsed.data.suggestion !== undefined
          ? { suggestion: parsed.data.suggestion }
          : {}),
      },
    });
    const body: UpdateFindingResponse = {
      id: finding.id,
      teacherStatus: finding.teacherStatus,
    };
    return NextResponse.json(body);
  } catch {
    return jsonError("Finding not found", 404);
  }
}
