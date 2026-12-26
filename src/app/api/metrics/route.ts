import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError, parseQuery, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { metricQuerySchema } from "@/lib/validation/operational";

export async function GET(request: NextRequest) {
  try {
    const authorization = await requirePermission("infrastructure:read");
    if (!authorization.authorized) return authorization.response;
    const parsed = parseQuery(request, metricQuerySchema);
    if ("response" in parsed) return parsed.response;

    const query = parsed.data;
    const where: Prisma.MetricWhereInput = {
      ...(query.serverId ? { serverId: query.serverId } : {}),
      ...(query.applicationId ? { applicationId: query.applicationId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.from || query.to
        ? {
            recordedAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };
    const data = await prisma.metric.findMany({
      where,
      orderBy: { recordedAt: "desc" },
      take: query.limit,
    });
    return NextResponse.json({ data: data.reverse(), query });
  } catch (error) {
    return handleApiError(error);
  }
}
