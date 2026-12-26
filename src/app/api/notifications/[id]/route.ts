import { NextResponse, type NextRequest } from "next/server";
import { ApiError, auditedMutation, handleApiError, parseRequestBody, requirePermission } from "@/lib/api/http";
import { idSchema } from "@/lib/validation/common";
import { notificationUpdateSchema } from "@/lib/validation/operational";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const authorization = await requirePermission("dashboard:read");
    if (!authorization.authorized) return authorization.response;
    const { id } = await context.params;
    const validId = idSchema.safeParse(id);
    if (!validId.success) {
      return NextResponse.json({ error: "Invalid notification id.", code: "VALIDATION_ERROR" }, { status: 400 });
    }
    const parsed = await parseRequestBody(request, notificationUpdateSchema);
    if ("response" in parsed) return parsed.response;

    const notification = await auditedMutation(
      authorization.principal.id,
      parsed.data.isRead ? "NOTIFICATION_READ" : "NOTIFICATION_UNREAD",
      "Notification",
      async (transaction) => {
        const before = await transaction.notification.findFirst({
          where: { id: validId.data, userId: authorization.principal.id },
        });
        if (!before) throw new ApiError("Notification not found.", 404, "NOT_FOUND");
        const record = await transaction.notification.update({
          where: { id: before.id },
          data: { readAt: parsed.data.isRead ? new Date() : null },
        });
        return { id: record.id, result: record, before, after: record };
      },
    );
    return NextResponse.json({ data: notification });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const authorization = await requirePermission("dashboard:read");
    if (!authorization.authorized) return authorization.response;
    const { id } = await context.params;
    const validId = idSchema.safeParse(id);
    if (!validId.success) {
      return NextResponse.json({ error: "Invalid notification id.", code: "VALIDATION_ERROR" }, { status: 400 });
    }
    const deleted = await auditedMutation(
      authorization.principal.id,
      "NOTIFICATION_DELETED",
      "Notification",
      async (transaction) => {
        const before = await transaction.notification.findFirst({
          where: { id: validId.data, userId: authorization.principal.id },
        });
        if (!before) throw new ApiError("Notification not found.", 404, "NOT_FOUND");
        await transaction.notification.delete({ where: { id: before.id } });
        return { id: before.id, result: { id: before.id }, before };
      },
    );
    return NextResponse.json({ data: deleted });
  } catch (error) {
    return handleApiError(error);
  }
}
