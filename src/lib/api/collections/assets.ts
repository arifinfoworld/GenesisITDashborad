import { Prisma } from "@prisma/client";
import { createCollectionHandlers, notFoundRecord } from "@/lib/api/collection";
import { prisma } from "@/lib/prisma";
import { assetCreateSchema, assetListQuerySchema, assetUpdateSchema } from "@/lib/validation/resources";

function orderBy(sortBy: string, direction: "asc" | "desc"): Prisma.AssetOrderByWithRelationInput {
  switch (sortBy) {
    case "name":
      return { name: direction };
    case "status":
      return { status: direction };
    case "warrantyExpiry":
      return { warrantyExpiry: direction };
    case "createdAt":
      return { createdAt: direction };
    default:
      return { assetTag: direction };
  }
}

function asDate(value: string | null | undefined): Date | null | undefined {
  return value === undefined ? undefined : value === null ? null : new Date(value);
}

export const assetHandlers = createCollectionHandlers({
  entityType: "Asset",
  permission: "assets",
  querySchema: assetListQuerySchema,
  createSchema: assetCreateSchema,
  updateSchema: assetUpdateSchema,
  async list(query) {
    const where: Prisma.AssetWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.search
        ? {
            OR: [
              { assetTag: { contains: query.search, mode: "insensitive" } },
              { name: { contains: query.search, mode: "insensitive" } },
              { serialNumber: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.asset.findMany({
        where,
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
          department: { select: { id: true, name: true } },
        },
        orderBy: orderBy(query.sortBy, query.sortDirection),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.asset.count({ where }),
    ]);
    return { data, total, page: query.page, pageSize: query.pageSize };
  },
  find(id) {
    return prisma.asset.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true } },
      },
    });
  },
  create(transaction, input) {
    return transaction.asset.create({
      data: {
        ...input,
        purchaseDate: asDate(input.purchaseDate),
        warrantyExpiry: asDate(input.warrantyExpiry),
        purchaseCost: input.purchaseCost === undefined || input.purchaseCost === null
          ? input.purchaseCost
          : new Prisma.Decimal(input.purchaseCost),
        assignedToId: input.assignedToId ?? null,
        departmentId: input.departmentId ?? null,
      },
    });
  },
  async update(transaction, id, input) {
    const before = await transaction.asset.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Asset");
    const { purchaseDate, warrantyExpiry, purchaseCost, ...rest } = input;
    const record = await transaction.asset.update({
      where: { id },
      data: {
        ...rest,
        ...(purchaseDate !== undefined ? { purchaseDate: asDate(purchaseDate) } : {}),
        ...(warrantyExpiry !== undefined ? { warrantyExpiry: asDate(warrantyExpiry) } : {}),
        ...(purchaseCost !== undefined
          ? { purchaseCost: purchaseCost === null ? null : new Prisma.Decimal(purchaseCost) }
          : {}),
      },
    });
    return { before, record };
  },
  async remove(transaction, id) {
    const before = await transaction.asset.findUnique({ where: { id } });
    if (!before) throw notFoundRecord("Asset");
    await transaction.asset.delete({ where: { id } });
    return { before };
  },
});
