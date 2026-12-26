import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { slaPolicyCreateSchema, slaPolicyListQuerySchema, slaPolicyUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.SLAPolicyOrderByWithRelationInput {
  switch (sortBy) {
    case "priority":
      return { priority: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { name: direction };
  }
}

export const slaPolicyHandlers = createCollectionHandlers({
  entityType: "SLAPolicy",
  permission: "sla",
  querySchema: slaPolicyListQuerySchema,
  createSchema: slaPolicyCreateSchema,
  updateSchema: slaPolicyUpdateSchema,
  async list(query) {
    const where: Prisma.SLAPolicyWhereInput = {
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.isActive ? { isActive: query.isActive === "true" } : {}),
      ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.sLAPolicy.findMany({
        where,
        include: { _count: { select: { tickets: true } } },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.sLAPolicy.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.sLAPolicy.findUnique({
      where: { id },
      include: { _count: { select: { tickets: true } } },
    });
  },
  create(transaction, input) {
    return transaction.sLAPolicy.create({ data: input });
  },
  async update(transaction, id, input) {
    const before = await transaction.sLAPolicy.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("SLA policy");
    const record = await transaction.sLAPolicy.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.sLAPolicy.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("SLA policy");
    await transaction.sLAPolicy.delete({ where: { id } });
    return { before };
  },
});
