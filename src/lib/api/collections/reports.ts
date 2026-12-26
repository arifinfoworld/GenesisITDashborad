import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { reportCreateSchema, reportListQuerySchema, reportUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.ReportOrderByWithRelationInput {
  switch (sortBy) {
    case "name":
      return { name: direction };
    case "nextRunAt":
      return { nextRunAt: direction };
    default:
      return { createdAt: direction };
  }
}

function jsonValue(value: unknown): Prisma.InputJsonValue {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new Error("Report JSON values must be serializable.");
  }
  return JSON.parse(serialized) as Prisma.InputJsonValue;
}

function dateValue(value: string | null | undefined): Date | null | undefined {
  return value === undefined ? undefined : value === null ? null : new Date(value);
}

export const reportHandlers = createCollectionHandlers({
  entityType: "Report",
  permission: "reports",
  querySchema: reportListQuerySchema,
  createSchema: reportCreateSchema,
  updateSchema: reportUpdateSchema,
  async list(query, principal) {
    const where: Prisma.ReportWhereInput = {
      ...(query.frequency ? { frequency: query.frequency } : {}),
      ...(principal.permissions.includes("*") || principal.permissions.includes("reports:manage")
        ? {}
        : { createdById: principal.id }),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.report.findMany({
        where,
        include: { createdBy: { select: { id: true, name: true } } },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.report.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id, principal) {
    return prisma.report.findFirst({
      where: {
        id,
        ...(principal.permissions.includes("*") || principal.permissions.includes("reports:manage")
          ? {}
          : { createdById: principal.id }),
      },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  },
  create(transaction, input, principal) {
    return transaction.report.create({
      data: {
        name: input.name,
        description: input.description,
        format: input.format,
        frequency: input.frequency,
        filters: input.filters == null ? Prisma.DbNull : jsonValue(input.filters),
        recipients: input.recipients == null ? Prisma.DbNull : jsonValue(input.recipients),
        nextRunAt: dateValue(input.nextRunAt),
        createdById: principal.id,
      },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  },
  async update(transaction, id, input, principal) {
    const where: Prisma.ReportWhereInput = {
      id,
      ...(principal.permissions.includes("*") || principal.permissions.includes("reports:manage")
        ? {}
        : { createdById: principal.id }),
    };
    const before = await transaction.report.findFirst({ where });
    if (!before) throw notFoundRecord("Report");
    const { filters, recipients, nextRunAt, ...rest } = input;
    const record = await transaction.report.update({
      where: { id },
      data: {
        ...rest,
        ...(filters !== undefined
          ? { filters: filters === null ? Prisma.DbNull : jsonValue(filters) }
          : {}),
        ...(recipients !== undefined
          ? { recipients: recipients === null ? Prisma.DbNull : jsonValue(recipients) }
          : {}),
        ...(nextRunAt !== undefined ? { nextRunAt: dateValue(nextRunAt) } : {}),
      },
      include: { createdBy: { select: { id: true, name: true } } },
    });
    return { before, record };
  },
  async remove(transaction, id, principal) {
    const before = await transaction.report.findFirst({
      where: {
        id,
        ...(principal.permissions.includes("*") || principal.permissions.includes("reports:manage")
          ? {}
          : { createdById: principal.id }),
      },
    });
    if (!before) throw notFoundRecord("Report");
    await transaction.report.delete({ where: { id } });
    return { before };
  },
});
