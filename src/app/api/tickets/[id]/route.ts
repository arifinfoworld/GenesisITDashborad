import { Prisma, TicketStatus } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, auditedMutation, handleApiError, parseRequestBody, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { idSchema } from "@/lib/validation/common";
import { ticketUpdateSchema } from "@/lib/validation/tickets";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const authorization = await requirePermission("tickets:read");
    if (!authorization.authorized) return authorization.response;
    const { id } = await params;
    const validId = idSchema.safeParse(id);
    if (!validId.success) {
      return NextResponse.json({ error: "Invalid ticket id.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const ticket = await prisma.ticket.findUnique({
      where: { id: validId.data },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        assignee: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true } },
        slaPolicy: true,
        comments: {
          where:
            authorization.principal.permissions.includes("*") ||
            authorization.principal.permissions.includes("tickets:manage")
              ? {}
              : { isInternal: false },
          include: { author: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json({ data: ticket });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const authorization = await requirePermission("tickets:update");
    if (!authorization.authorized) return authorization.response;

    const { id } = await params;
    const validId = idSchema.safeParse(id);
    if (!validId.success) {
      return NextResponse.json({ error: "Invalid ticket id.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const parsed = await parseRequestBody(request, ticketUpdateSchema);
    if ("response" in parsed) return parsed.response;
    const input = parsed.data;

    const ticket = await auditedMutation(
      authorization.principal.id,
      "TICKET_UPDATED",
      "Ticket",
      async (transaction) => {
        const before = await transaction.ticket.findUnique({ where: { id: validId.data } });
        if (!before) {
          throw new ApiError("Ticket not found.", 404, "NOT_FOUND");
        }
        const startsResponseClock =
          input.status === TicketStatus.IN_PROGRESS ||
          input.status === TicketStatus.RESOLVED ||
          input.status === TicketStatus.CLOSED;

        const updateData: Prisma.TicketUpdateInput = {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
          ...(input.dueAt !== undefined ? { dueAt: input.dueAt ? new Date(input.dueAt) : null } : {}),
          ...(input.status !== undefined
            ? {
                status: input.status,
                resolvedAt:
                  input.status === TicketStatus.RESOLVED || input.status === TicketStatus.CLOSED
                    ? before.resolvedAt ?? new Date()
                    : null,
                ...(startsResponseClock && !before.firstResponseAt
                  ? { firstResponseAt: new Date() }
                  : {}),
              }
            : {}),
        };

        if (input.priority !== undefined && input.priority !== before.priority) {
          const policy = await transaction.sLAPolicy.findFirst({
            where: { priority: input.priority, isActive: true },
          });
          if (!policy) {
            throw new ApiError(
              `No active SLA policy is configured for ${input.priority}.`,
              409,
              "SLA_POLICY_MISSING",
            );
          }
          updateData.slaPolicy = { connect: { id: policy.id } };
          if (input.dueAt === undefined) {
            updateData.dueAt = new Date(before.createdAt.getTime() + policy.resolutionTimeMinutes * 60_000);
          }
        }

        const updated = await transaction.ticket.update({
          where: { id: validId.data },
          data: updateData,
          include: {
            requester: { select: { id: true, name: true, email: true } },
            assignee: { select: { id: true, name: true, email: true } },
            department: { select: { id: true, name: true } },
            slaPolicy: true,
          },
        });

        return { id: updated.id, result: updated, before, after: updated };
      },
    );

    return NextResponse.json({ data: ticket });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const authorization = await requirePermission("tickets:delete");
    if (!authorization.authorized) return authorization.response;

    const { id } = await params;
    const validId = idSchema.safeParse(id);
    if (!validId.success) {
      return NextResponse.json({ error: "Invalid ticket id.", code: "VALIDATION_ERROR" }, { status: 400 });
    }

    const deleted = await auditedMutation(
      authorization.principal.id,
      "TICKET_DELETED",
      "Ticket",
      async (transaction) => {
        const before = await transaction.ticket.findUnique({ where: { id: validId.data } });
        if (!before) {
          throw new ApiError("Ticket not found.", 404, "NOT_FOUND");
        }
        const record = await transaction.ticket.delete({ where: { id: validId.data } });
        return { id: record.id, result: { id: record.id }, before };
      },
    );

    return NextResponse.json({ data: deleted });
  } catch (error) {
    return handleApiError(error);
  }
}
