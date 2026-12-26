import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError, parseQuery, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { auditLogQuerySchema } from "@/lib/validation/operational";

export async function GET(request: NextRequest) {
  try {
    const authorization = await requirePermission("audit:read");
    if (!authorization.authorized) return authorization.response;
    const parsed = parseQuery(request, auditLogQuerySchema);
    if ("response" in parsed) return parsed.response;

    const { page, pageSize, actorId, entityType, action, search } = parsed.data;
    const where: Prisma.AuditLogWhereInput = {
      ...(actorId ? { actorId } : {}),
      ...(entityType ? { entityType } : {}),
      ...(action ? { action } : {}),
      ...(search
        ? {
            OR: [
              { entityId: { contains: search, mode: "insensitive" } },
              { action: { contains: search, mode: "insensitive" } },
              { entityType: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
    ]);
    return NextResponse.json({
      data,
      pagination: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
