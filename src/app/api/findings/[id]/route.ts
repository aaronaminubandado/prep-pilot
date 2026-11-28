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
    const body: UpdateFindingResponse = {
      id,
      teacherStatus: parsed.data.teacherStatus,
    };
    return NextResponse.json(body);
  }

  try {
    const finding = await prisma.finding.update({
      where: { id },
      data: { teacherStatus: parsed.data.teacherStatus },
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
