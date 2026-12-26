import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, auditedMutation, handleApiError, parseQuery, parseRequestBody, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { ticketCreateSchema, ticketListQuerySchema } from "@/lib/validation/tickets";

function ticketOrderBy(
  sortBy: "createdAt" | "updatedAt" | "priority" | "status" | "ticketNumber",
  sortDirection: "asc" | "desc",
): Prisma.TicketOrderByWithRelationInput {
  switch (sortBy) {
    case "createdAt":
      return { createdAt: sortDirection };
    case "updatedAt":
      return { updatedAt: sortDirection };
    case "priority":
      return { priority: sortDirection };
    case "status":
      return { status: sortDirection };
    case "ticketNumber":
      return { ticketNumber: sortDirection };
  }
}

export async function GET(request: NextRequest) {
  try {
    const authorization = await requirePermission("tickets:read");
    if (!authorization.authorized) return authorization.response;

    const parsed = parseQuery(request, ticketListQuerySchema);
    if ("response" in parsed) return parsed.response;

    const { page, pageSize, search, status, priority, departmentId, assigneeId, sortBy, sortDirection } = parsed.data;
    const where: Prisma.TicketWhereInput = {
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(assigneeId ? { assigneeId } : {}),
      ...(search
        ? {
            OR: [
              { ticketNumber: { contains: search, mode: "insensitive" } },
              { title: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [tickets, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        include: {
          requester: { select: { id: true, name: true, email: true } },
          assignee: { select: { id: true, name: true, email: true } },
          department: { select: { id: true, name: true } },
          slaPolicy: true,
        },
        orderBy: ticketOrderBy(sortBy, sortDirection),
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.ticket.count({ where }),
    ]);

    return NextResponse.json({
      data: tickets,
      pagination: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authorization = await requirePermission("tickets:create");
    if (!authorization.authorized) return authorization.response;

    const parsed = await parseRequestBody(request, ticketCreateSchema);
    if ("response" in parsed) return parsed.response;
    const input = parsed.data;

    const ticket = await auditedMutation(
      authorization.principal.id,
      "TICKET_CREATED",
      "Ticket",
      async (transaction) => {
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

        const created = await transaction.ticket.create({
          data: {
            ticketNumber: `IT-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`,
            title: input.title,
            description: input.description,
            type: input.type,
            priority: input.priority,
            requesterId: authorization.principal.id,
            assigneeId: input.assigneeId ?? null,
            departmentId: input.departmentId ?? null,
            slaPolicyId: policy.id,
            dueAt: input.dueAt ? new Date(input.dueAt) : new Date(Date.now() + policy.resolutionTimeMinutes * 60_000),
          },
          include: {
            requester: { select: { id: true, name: true, email: true } },
            assignee: { select: { id: true, name: true, email: true } },
            department: { select: { id: true, name: true } },
            slaPolicy: true,
          },
        });

        return { id: created.id, result: created, after: created };
      },
    );

    return NextResponse.json({ data: ticket }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
