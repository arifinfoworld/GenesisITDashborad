import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { incidentCreateSchema, incidentListQuerySchema, incidentUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.IncidentOrderByWithRelationInput {
  switch (sortBy) {
    case "severity":
      return { severity: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { startedAt: direction };
  }
}

function dateValue(value: string | null | undefined): Date | null | undefined {
  return value === undefined ? undefined : value === null ? null : new Date(value);
}

export const incidentHandlers = createCollectionHandlers({
  entityType: "Incident",
  permission: "incidents",
  querySchema: incidentListQuerySchema,
  createSchema: incidentCreateSchema,
  updateSchema: incidentUpdateSchema,
  async list(query) {
    const where: Prisma.IncidentWhereInput = {
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.search
        ? {
            OR: [
              { incidentNumber: { contains: query.search, mode: "insensitive" } },
              { title: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.incident.findMany({
        where,
        include: {
          reporter: { select: { id: true, name: true, email: true } },
          application: { select: { id: true, name: true } },
          server: { select: { id: true, hostname: true } },
          ticket: { select: { id: true, ticketNumber: true } },
        },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.incident.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.incident.findUnique({
      where: { id },
      include: {
        reporter: { select: { id: true, name: true, email: true } },
        application: { select: { id: true, name: true } },
        server: { select: { id: true, hostname: true } },
        ticket: { select: { id: true, ticketNumber: true } },
      },
    });
  },
  create(transaction, input, principal) {
    return transaction.incident.create({
      data: {
        incidentNumber: `INC-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`,
        title: input.title,
        description: input.description,
        severity: input.severity,
        startedAt: input.startedAt ? new Date(input.startedAt) : new Date(),
        resolvedAt: dateValue(input.resolvedAt),
        reporterId: principal.id,
        ticketId: input.ticketId ?? null,
        applicationId: input.applicationId ?? null,
        serverId: input.serverId ?? null,
      },
      include: {
        reporter: { select: { id: true, name: true } },
        application: { select: { id: true, name: true } },
        server: { select: { id: true, hostname: true } },
        ticket: { select: { id: true, ticketNumber: true } },
      },
    });
  },
  async update(transaction, id, input) {
    const before = await transaction.incident.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Incident");
    const { startedAt, resolvedAt, ...rest } = input;
    const record = await transaction.incident.update({
      where: { id },
      data: {
        ...rest,
        ...(startedAt !== undefined ? { startedAt: new Date(startedAt) } : {}),
        ...(resolvedAt !== undefined ? { resolvedAt: dateValue(resolvedAt) } : {}),
      },
      include: {
        reporter: { select: { id: true, name: true } },
        application: { select: { id: true, name: true } },
        server: { select: { id: true, hostname: true } },
        ticket: { select: { id: true, ticketNumber: true } },
      },
    });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.incident.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Incident");
    await transaction.incident.delete({ where: { id } });
    return { before };
  },
});
