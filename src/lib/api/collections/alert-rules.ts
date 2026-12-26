import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { alertRuleCreateSchema, alertRuleListQuerySchema, alertRuleUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.AlertRuleOrderByWithRelationInput {
  switch (sortBy) {
    case "metric":
      return { metric: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { name: direction };
  }
}

export const alertRuleHandlers = createCollectionHandlers({
  entityType: "AlertRule",
  permission: "settings",
  querySchema: alertRuleListQuerySchema,
  createSchema: alertRuleCreateSchema,
  updateSchema: alertRuleUpdateSchema,
  async list(query) {
    const where: Prisma.AlertRuleWhereInput = {
      ...(query.metric ? { metric: query.metric } : {}),
      ...(query.isEnabled ? { isEnabled: query.isEnabled === "true" } : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: "insensitive" } }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.alertRule.findMany({
        where,
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.alertRule.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.alertRule.findUnique({ where: { id } });
  },
  create(transaction, input) {
    return transaction.alertRule.create({ data: input });
  },
  async update(transaction, id, input) {
    const before = await transaction.alertRule.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Alert rule");
    const record = await transaction.alertRule.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.alertRule.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Alert rule");
    await transaction.alertRule.delete({ where: { id } });
    return { before };
  },
});
