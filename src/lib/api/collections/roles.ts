import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { roleCreateSchema, roleListQuerySchema, roleUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.RoleOrderByWithRelationInput {
  return sortBy === "createdAt" ? { createdAt: direction } : { name: direction };
}

export const roleHandlers = createCollectionHandlers({
  entityType: "Role",
  permission: "users",
  querySchema: roleListQuerySchema,
  createSchema: roleCreateSchema,
  updateSchema: roleUpdateSchema,
  async list(query) {
    const where: Prisma.RoleWhereInput = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {};
    const [data, total] = await Promise.all([
      prisma.role.findMany({
        where,
        include: { _count: { select: { users: true } } },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.role.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
  },
  create(transaction, input) {
    return transaction.role.create({
      data: { ...input, permissions: input.permissions },
    });
  },
  async update(transaction, id, input) {
    const before = await transaction.role.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Role");
    if (
      before.name === "Admin" &&
      ((input.name !== undefined && input.name !== "Admin") ||
        (input.permissions !== undefined && !input.permissions.includes("*")))
    ) {
      throw new ApiError("The built-in Admin role must retain its name and full permissions.", 409, "PROTECTED_ROLE");
    }
    const record = await transaction.role.update({
      where: { id },
      data: input.permissions === undefined
        ? { name: input.name, description: input.description }
        : {
            name: input.name,
            description: input.description,
            permissions: input.permissions,
          },
    });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.role.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Role");
    if (before.name === "Admin") {
      throw new ApiError("The built-in Admin role cannot be deleted.", 409, "PROTECTED_ROLE");
    }
    await transaction.role.delete({ where: { id } });
    return { before };
  },
});
