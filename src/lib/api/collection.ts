import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auditedMutation, handleApiError, parseQuery, parseRequestBody, requirePermission, ApiError, type ApiPrincipal } from "@/lib/api/http";
import { idSchema } from "@/lib/validation/common";
import type { Prisma } from "@prisma/client";

type CollectionDefinition<
  TQuery extends z.ZodType,
  TCreate extends z.ZodType,
  TUpdate extends z.ZodType,
  TRecord extends { id: string },
> = {
  entityType: string;
  permission: string;
  querySchema: TQuery;
  createSchema: TCreate;
  updateSchema: TUpdate;
  list: (
    query: z.output<TQuery>,
    principal: ApiPrincipal,
  ) => Promise<{ data: TRecord[]; total: number; page: number; pageSize: number }>;
  find: (id: string, principal: ApiPrincipal) => Promise<TRecord | null>;
  create: (
    transaction: Prisma.TransactionClient,
    input: z.output<TCreate>,
    principal: ApiPrincipal,
  ) => Promise<TRecord>;
  update: (
    transaction: Prisma.TransactionClient,
    id: string,
    input: z.output<TUpdate>,
    principal: ApiPrincipal,
  ) => Promise<{ before: unknown; record: TRecord }>;
  remove: (
    transaction: Prisma.TransactionClient,
    id: string,
    principal: ApiPrincipal,
  ) => Promise<{ before: unknown }>;
};

export function createCollectionHandlers<
  TQuery extends z.ZodType,
  TCreate extends z.ZodType,
  TUpdate extends z.ZodType,
  TRecord extends { id: string },
>(definition: CollectionDefinition<TQuery, TCreate, TUpdate, TRecord>) {
  const readPermission = `${definition.permission}:read`;
  const managePermission = `${definition.permission}:manage`;

  return {
    list: async (request: NextRequest) => {
      try {
        const authorization = await requirePermission(readPermission);
        if (!authorization.authorized) return authorization.response;
        const parsed = parseQuery(request, definition.querySchema);
        if ("response" in parsed) return parsed.response;
        const result = await definition.list(parsed.data, authorization.principal);
        return NextResponse.json(result);
      } catch (error) {
        return handleApiError(error);
      }
    },
    get: async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
      try {
        const authorization = await requirePermission(readPermission);
        if (!authorization.authorized) return authorization.response;
        const { id } = await context.params;
        const parsedId = idSchema.safeParse(id);
        if (!parsedId.success) {
          return NextResponse.json({ error: "Invalid record id.", code: "VALIDATION_ERROR" }, { status: 400 });
        }
        const record = await definition.find(parsedId.data, authorization.principal);
        if (!record) {
          return NextResponse.json({ error: "Record not found.", code: "NOT_FOUND" }, { status: 404 });
        }
        return NextResponse.json({ data: record });
      } catch (error) {
        return handleApiError(error);
      }
    },
    create: async (request: NextRequest) => {
      try {
        const authorization = await requirePermission(managePermission);
        if (!authorization.authorized) return authorization.response;
        const parsed = await parseRequestBody(request, definition.createSchema);
        if ("response" in parsed) return parsed.response;
        const record = await auditedMutation(
          authorization.principal.id,
          `${definition.entityType.toUpperCase()}_CREATED`,
          definition.entityType,
          async (transaction) => {
            const created = await definition.create(transaction, parsed.data, authorization.principal);
            return { id: created.id, result: created, after: created };
          },
        );
        return NextResponse.json({ data: record }, { status: 201 });
      } catch (error) {
        return handleApiError(error);
      }
    },
    update: async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
      try {
        const authorization = await requirePermission(managePermission);
        if (!authorization.authorized) return authorization.response;
        const { id } = await context.params;
        const parsedId = idSchema.safeParse(id);
        if (!parsedId.success) {
          return NextResponse.json({ error: "Invalid record id.", code: "VALIDATION_ERROR" }, { status: 400 });
        }
        const parsed = await parseRequestBody(request, definition.updateSchema);
        if ("response" in parsed) return parsed.response;
        const record = await auditedMutation(
          authorization.principal.id,
          `${definition.entityType.toUpperCase()}_UPDATED`,
          definition.entityType,
          async (transaction) => {
            const updated = await definition.update(
              transaction,
              parsedId.data,
              parsed.data,
              authorization.principal,
            );
            return {
              id: updated.record.id,
              result: updated.record,
              before: updated.before,
              after: updated.record,
            };
          },
        );
        return NextResponse.json({ data: record });
      } catch (error) {
        return handleApiError(error);
      }
    },
    remove: async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
      try {
        const authorization = await requirePermission(managePermission);
        if (!authorization.authorized) return authorization.response;
        const { id } = await context.params;
        const parsedId = idSchema.safeParse(id);
        if (!parsedId.success) {
          return NextResponse.json({ error: "Invalid record id.", code: "VALIDATION_ERROR" }, { status: 400 });
        }
        const deleted = await auditedMutation(
          authorization.principal.id,
          `${definition.entityType.toUpperCase()}_DELETED`,
          definition.entityType,
          async (transaction) => {
            const removed = await definition.remove(transaction, parsedId.data, authorization.principal);
            return {
              id: parsedId.data,
              result: { id: parsedId.data },
              before: removed.before,
            };
          },
        );
        return NextResponse.json({ data: deleted });
      } catch (error) {
        return handleApiError(error);
      }
    },
  };
}

export function notFoundRecord(entityType: string): ApiError {
  return new ApiError(`${entityType} not found.`, 404, "NOT_FOUND");
}
