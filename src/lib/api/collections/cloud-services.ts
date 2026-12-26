import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { cloudServiceCreateSchema, cloudServiceListQuerySchema, cloudServiceUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.CloudServiceOrderByWithRelationInput {
  switch (sortBy) {
    case "provider":
      return { provider: direction };
    case "category":
      return { category: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { name: direction };
  }
}

export const cloudServiceHandlers = createCollectionHandlers({
  entityType: "CloudService",
  permission: "cloud-costs",
  querySchema: cloudServiceListQuerySchema,
  createSchema: cloudServiceCreateSchema,
  updateSchema: cloudServiceUpdateSchema,
  async list(query) {
    const where: Prisma.CloudServiceWhereInput = {
      ...(query.category ? { category: query.category } : {}),
      ...(query.provider ? { provider: query.provider } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { provider: { contains: query.search, mode: "insensitive" } },
              { region: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.cloudService.findMany({
        where,
        include: { _count: { select: { costs: true } } },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.cloudService.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.cloudService.findUnique({
      where: { id },
      include: { costs: { orderBy: [{ year: "desc" }, { month: "desc" }], take: 24 } },
    });
  },
  create(transaction, input) {
    return transaction.cloudService.create({ data: input });
  },
  async update(transaction, id, input) {
    const before = await transaction.cloudService.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Cloud service");
    const record = await transaction.cloudService.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.cloudService.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Cloud service");
    await transaction.cloudService.delete({ where: { id } });
    return { before };
  },
});
