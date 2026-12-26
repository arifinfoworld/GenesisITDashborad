import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { serverCreateSchema, serverListQuerySchema, serverUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.ServerOrderByWithRelationInput {
  switch (sortBy) {
    case "status":
      return { status: direction };
    case "uptimePercent":
      return { uptimePercent: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { hostname: direction };
  }
}

export const serverHandlers = createCollectionHandlers({
  entityType: "Server",
  permission: "infrastructure",
  querySchema: serverListQuerySchema,
  createSchema: serverCreateSchema,
  updateSchema: serverUpdateSchema,
  async list(query) {
    const where: Prisma.ServerWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.environment ? { environment: query.environment } : {}),
      ...(query.search
        ? {
            OR: [
              { hostname: { contains: query.search, mode: "insensitive" } },
              { location: { contains: query.search, mode: "insensitive" } },
              { operatingSystem: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.server.findMany({
        where,
        include: {
          metrics: {
            where: { type: { in: ["CPU", "RAM", "DISK", "NETWORK"] } },
            orderBy: { recordedAt: "desc" },
            take: 4,
          },
        },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.server.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.server.findUnique({
      where: { id },
      include: {
        metrics: { orderBy: { recordedAt: "desc" }, take: 100 },
        incidents: { orderBy: { startedAt: "desc" }, take: 20 },
      },
    });
  },
  create(transaction, input) {
    return transaction.server.create({ data: input });
  },
  async update(transaction, id, input) {
    const before = await transaction.server.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Server");
    const record = await transaction.server.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.server.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Server");
    await transaction.server.delete({ where: { id } });
    return { before };
  },
});
