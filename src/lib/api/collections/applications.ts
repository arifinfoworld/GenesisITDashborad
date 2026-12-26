import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { applicationCreateSchema, applicationListQuerySchema, applicationUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.ApplicationOrderByWithRelationInput {
  switch (sortBy) {
    case "status":
      return { status: direction };
    case "healthScore":
      return { healthScore: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { name: direction };
  }
}

export const applicationHandlers = createCollectionHandlers({
  entityType: "Application",
  permission: "applications",
  querySchema: applicationListQuerySchema,
  createSchema: applicationCreateSchema,
  updateSchema: applicationUpdateSchema,
  async list(query) {
    const where: Prisma.ApplicationWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { category: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.application.findMany({
        where,
        include: {
          owner: { select: { id: true, name: true, email: true } },
          department: { select: { id: true, name: true } },
        },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.application.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.application.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true } },
        metrics: { orderBy: { recordedAt: "desc" }, take: 100 },
        incidents: { orderBy: { startedAt: "desc" }, take: 20 },
      },
    });
  },
  create(transaction, input) {
    return transaction.application.create({
      data: {
        ...input,
        ownerId: input.ownerId ?? null,
        departmentId: input.departmentId ?? null,
      },
    });
  },
  async update(transaction, id, input) {
    const before = await transaction.application.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Application");
    const record = await transaction.application.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.application.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Application");
    await transaction.application.delete({ where: { id } });
    return { before };
  },
});
