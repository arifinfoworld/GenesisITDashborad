import { NextResponse, type NextRequest } from "next/server";
import { handleApiError, parseQuery, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const notificationListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  unreadOnly: z.enum(["true", "false"]).default("false"),
});

export async function GET(request: NextRequest) {
  try {
    const authorization = await requirePermission("dashboard:read");
    if (!authorization.authorized) return authorization.response;
    const parsed = parseQuery(request, notificationListSchema);
    if ("response" in parsed) return parsed.response;
    const { page, pageSize, unreadOnly } = parsed.data;
    const where = {
      userId: authorization.principal.id,
      ...(unreadOnly === "true" ? { readAt: null } : {}),
    };
    const [data, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: authorization.principal.id, readAt: null } }),
    ]);
    return NextResponse.json({
      data,
      unreadCount,
      pagination: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
