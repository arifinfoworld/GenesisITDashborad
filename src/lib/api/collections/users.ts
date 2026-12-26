import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { ApiError } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";
import { userCreateSchema, userListQuerySchema, userUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.UserOrderByWithRelationInput {
  switch (sortBy) {
    case "email":
      return { email: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { name: direction };
  }
}

const userSelection = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  roleId: true,
  departmentId: true,
  createdAt: true,
  updatedAt: true,
  role: { select: { id: true, name: true, permissions: true } },
  department: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

export const userHandlers = createCollectionHandlers({
  entityType: "User",
  permission: "users",
  querySchema: userListQuerySchema,
  createSchema: userCreateSchema,
  updateSchema: userUpdateSchema,
  async list(query) {
    const where: Prisma.UserWhereInput = {
      ...(query.roleId ? { roleId: query.roleId } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.isActive ? { isActive: query.isActive === "true" } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { email: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: userSelection,
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.user.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.user.findUnique({ where: { id }, select: userSelection });
  },
  async create(transaction, input) {
    const passwordHash = await bcrypt.hash(input.password, 12);
    return transaction.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash,
        roleId: input.roleId,
        departmentId: input.departmentId ?? null,
      },
      select: userSelection,
    });
  },
  async update(transaction, id, input, principal) {
    const before = await transaction.user.findUnique({ where: { id }, select: userSelection });
    if (!before) throw notFoundRecord("User");
    if (id === principal.id && input.isActive === false) {
      throw new ApiError("You cannot deactivate your own account.", 409, "PROTECTED_ACCOUNT");
    }
    if (
      before.role.name === "Admin" &&
      (input.isActive === false || (input.roleId !== undefined && input.roleId !== before.roleId))
    ) {
      const activeAdmins = await transaction.user.count({
        where: { isActive: true, role: { name: "Admin" } },
      });
      if (before.isActive && activeAdmins <= 1) {
        throw new ApiError("The last active Admin account cannot be deactivated or demoted.", 409, "LAST_ADMIN");
      }
    }
    const { password, email, ...rest } = input;
    const passwordHash = password ? await bcrypt.hash(password, 12) : undefined;
    const record = await transaction.user.update({
      where: { id },
      data: {
        ...rest,
        ...(email !== undefined ? { email: email.toLowerCase() } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: userSelection,
    });
    return { before, record };
  },
  async remove(transaction, id, principal) {
    const before = await transaction.user.findUnique({ where: { id }, select: userSelection });
    if (!before) throw notFoundRecord("User");
    if (id === principal.id) {
      throw new ApiError("You cannot delete your own account.", 409, "PROTECTED_ACCOUNT");
    }
    const adminCount = await transaction.user.count({
      where: { isActive: true, role: { name: "Admin" } },
    });
    if (before.isActive && before.role.name === "Admin" && adminCount <= 1) {
      throw new ApiError("The last active Admin account cannot be deleted.", 409, "LAST_ADMIN");
    }
    await transaction.user.delete({ where: { id } });
    return { before };
  },
});
