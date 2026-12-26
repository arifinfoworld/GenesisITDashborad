import { Prisma, TicketStatus } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, handleApiError, parseRequestBody, requirePermission, serializeAuditValue } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { ticketBulkUpdateSchema } from "@/lib/validation/tickets";

export async function PATCH(request: NextRequest) {
  try {
    const authorization = await requirePermission("tickets:update");
    if (!authorization.authorized) return authorization.response;

    const parsed = await parseRequestBody(request, ticketBulkUpdateSchema);
    if ("response" in parsed) return parsed.response;

    const updated = await prisma.$transaction(async (transaction) => {
      const before = await transaction.ticket.findMany({
        where: { id: { in: parsed.data.ids } },
      });
      if (before.length !== parsed.data.ids.length) {
        throw new ApiError("One or more tickets were not found.", 404, "NOT_FOUND");
      }

      const records = [];
      for (const ticket of before) {
        const startsResponseClock =
          parsed.data.status === TicketStatus.IN_PROGRESS ||
          parsed.data.status === TicketStatus.RESOLVED ||
          parsed.data.status === TicketStatus.CLOSED;
        const data: Prisma.TicketUpdateInput = {
          ...(parsed.data.status !== undefined
            ? {
                status: parsed.data.status,
                resolvedAt:
                  parsed.data.status === TicketStatus.RESOLVED || parsed.data.status === TicketStatus.CLOSED
                    ? ticket.resolvedAt ?? new Date()
                    : null,
                ...(startsResponseClock && !ticket.firstResponseAt
                  ? { firstResponseAt: new Date() }
                  : {}),
              }
            : {}),
          ...(parsed.data.assigneeId !== undefined ? { assigneeId: parsed.data.assigneeId } : {}),
        };
        if (parsed.data.priority !== undefined && parsed.data.priority !== ticket.priority) {
          const policy = await transaction.sLAPolicy.findFirst({
            where: { priority: parsed.data.priority, isActive: true },
          });
          if (!policy) {
            throw new ApiError(
              `No active SLA policy is configured for ${parsed.data.priority}.`,
              409,
              "SLA_POLICY_MISSING",
            );
          }
          data.priority = parsed.data.priority;
          data.slaPolicy = { connect: { id: policy.id } };
          data.dueAt = new Date(ticket.createdAt.getTime() + policy.resolutionTimeMinutes * 60_000);
        }

        const record = await transaction.ticket.update({
          where: { id: ticket.id },
          data,
        });
        await transaction.auditLog.create({
          data: {
            actorId: authorization.principal.id,
            action: "TICKET_BULK_UPDATED",
            entityType: "Ticket",
            entityId: ticket.id,
            before: serializeAuditValue(ticket),
            after: serializeAuditValue(record),
          },
        });
        records.push(record);
      }
      return records;
    });

    return NextResponse.json({ data: updated, updatedCount: updated.length });
  } catch (error) {
    return handleApiError(error);
  }
}
