import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { cloudCostCreateSchema, cloudCostListQuerySchema, cloudCostUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.CloudCostOrderByWithRelationInput {
  switch (sortBy) {
    case "month":
      return { month: direction };
    case "budget":
      return { budget: direction };
    case "actual":
      return { actual: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { year: direction };
  }
}

export const cloudCostHandlers = createCollectionHandlers({
  entityType: "CloudCost",
  permission: "cloud-costs",
  querySchema: cloudCostListQuerySchema,
  createSchema: cloudCostCreateSchema,
  updateSchema: cloudCostUpdateSchema,
  async list(query) {
    const where: Prisma.CloudCostWhereInput = {
      ...(query.year ? { year: query.year } : {}),
      ...(query.month ? { month: query.month } : {}),
      ...(query.serviceId ? { serviceId: query.serviceId } : {}),
      ...(query.search
        ? { service: { name: { contains: query.search, mode: "insensitive" } } }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.cloudCost.findMany({
        where,
        include: { service: true },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.cloudCost.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.cloudCost.findUnique({ where: { id }, include: { service: true } });
  },
  create(transaction, input) {
    return transaction.cloudCost.create({
      data: {
        ...input,
        budget: new Prisma.Decimal(input.budget),
        actual: new Prisma.Decimal(input.actual),
      },
      include: { service: true },
    });
  },
  async update(transaction, id, input) {
    const before = await transaction.cloudCost.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Cloud cost");
    const record = await transaction.cloudCost.update({
      where: { id },
      data: {
        ...input,
        ...(input.budget !== undefined ? { budget: new Prisma.Decimal(input.budget) } : {}),
        ...(input.actual !== undefined ? { actual: new Prisma.Decimal(input.actual) } : {}),
      },
      include: { service: true },
    });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.cloudCost.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Cloud cost");
    await transaction.cloudCost.delete({ where: { id } });
    return { before };
  },
});
