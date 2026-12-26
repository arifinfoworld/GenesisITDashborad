import { NextResponse, type NextRequest } from "next/server";
import { ApiError, auditedMutation, handleApiError, parseRequestBody, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { idSchema } from "@/lib/validation/common";
import { ticketCommentSchema } from "@/lib/validation/tickets";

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
    const ticketExists = await prisma.ticket.findUnique({
      where: { id: validId.data },
      select: { id: true },
    });
    if (!ticketExists) {
      return NextResponse.json({ error: "Ticket not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    const canReadInternal = authorization.principal.permissions.includes("*") ||
      authorization.principal.permissions.includes("tickets:manage");
    const comments = await prisma.ticketComment.findMany({
      where: {
        ticketId: validId.data,
        ...(canReadInternal ? {} : { isInternal: false }),
      },
      include: { author: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ data: comments });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const authorization = await requirePermission("tickets:manage");
    if (!authorization.authorized) return authorization.response;
    const { id } = await params;
    const validId = idSchema.safeParse(id);
    if (!validId.success) {
      return NextResponse.json({ error: "Invalid ticket id.", code: "VALIDATION_ERROR" }, { status: 400 });
    }
    const parsed = await parseRequestBody(request, ticketCommentSchema);
    if ("response" in parsed) return parsed.response;

    const comment = await auditedMutation(
      authorization.principal.id,
      "TICKET_COMMENT_CREATED",
      "TicketComment",
      async (transaction) => {
        const ticket = await transaction.ticket.findUnique({ where: { id: validId.data } });
        if (!ticket) {
          throw new ApiError("Ticket not found.", 404, "NOT_FOUND");
        }
        const created = await transaction.ticketComment.create({
          data: {
            ticketId: validId.data,
            authorId: authorization.principal.id,
            body: parsed.data.body,
            isInternal: parsed.data.isInternal,
          },
          include: { author: { select: { id: true, name: true } } },
        });
        return { id: created.id, result: created, after: created };
      },
    );

    return NextResponse.json({ data: comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
