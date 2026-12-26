import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { departmentCreateSchema, departmentListQuerySchema, departmentUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.DepartmentOrderByWithRelationInput {
  switch (sortBy) {
    case "code":
      return { code: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { name: direction };
  }
}

export const departmentHandlers = createCollectionHandlers({
  entityType: "Department",
  permission: "departments",
  querySchema: departmentListQuerySchema,
  createSchema: departmentCreateSchema,
  updateSchema: departmentUpdateSchema,
  async list(query) {
    const where: Prisma.DepartmentWhereInput = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { code: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {};
    const [data, total] = await Promise.all([
      prisma.department.findMany({
        where,
        include: { _count: { select: { users: true, tickets: true, assets: true } } },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.department.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.department.findUnique({
      where: { id },
      include: { _count: { select: { users: true, tickets: true, assets: true } } },
    });
  },
  create(transaction, input) {
    return transaction.department.create({ data: input });
  },
  async update(transaction, id, input) {
    const before = await transaction.department.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Department");
    const record = await transaction.department.update({ where: { id }, data: input });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.department.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Department");
    await transaction.department.delete({ where: { id } });
    return { before };
  },
});
