import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import {
  dashboardThresholdCreateSchema,
  dashboardThresholdListQuerySchema,
  dashboardThresholdUpdateSchema,
} from "@/lib/validation/resources";

export const thresholdHandlers = createCollectionHandlers({
  entityType: "DashboardThreshold",
  permission: "settings",
  querySchema: dashboardThresholdListQuerySchema,
  createSchema: dashboardThresholdCreateSchema,
  updateSchema: dashboardThresholdUpdateSchema,
  async list(query) {
    const where: Prisma.DashboardThresholdWhereInput = query.search
      ? { metric: { contains: query.search, mode: "insensitive" } }
      : {};
    const [data, total] = await Promise.all([
      prisma.dashboardThreshold.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortDirection },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.dashboardThreshold.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.dashboardThreshold.findUnique({ where: { id } });
  },
  create(transaction, input) {
    return transaction.dashboardThreshold.create({ data: input });
  },
  async update(transaction, id, input) {
    const before = await transaction.dashboardThreshold.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Dashboard threshold");
    const greenThreshold = input.greenThreshold ?? before.greenThreshold;
    const amberThreshold = input.amberThreshold ?? before.amberThreshold;
    if (greenThreshold < amberThreshold) {
      throw new ApiError(
        "Green threshold must be greater than or equal to amber threshold.",
        400,
        "VALIDATION_ERROR",
      );
    }
    const record = await transaction.dashboardThreshold.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.dashboardThreshold.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Dashboard threshold");
    await transaction.dashboardThreshold.delete({ where: { id } });
    return { before };
  },
});
