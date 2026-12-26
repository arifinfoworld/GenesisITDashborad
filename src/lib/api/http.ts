import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

export type ApiPrincipal = {
  id: string;
  email: string;
  name: string;
  role: string;
  departmentId: string | null;
  permissions: string[];
};

export type AuthorizationResult =
  | { authorized: true; principal: ApiPrincipal }
  | { authorized: false; response: NextResponse };

export async function requirePermission(permission: string): Promise<AuthorizationResult> {
  const { getServerSession } = await import("next-auth");
  const { authOptions } = await import("@/lib/auth");
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!userId) {
    return {
      authorized: false,
      response: NextResponse.json({ error: "Authentication required.", code: "UNAUTHORIZED" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });

  if (!user?.isActive) {
    return {
      authorized: false,
      response: NextResponse.json({ error: "Account is inactive or unavailable.", code: "FORBIDDEN" }, { status: 403 }),
    };
  }

  const permissionValue = user.role.permissions;
  if (!Array.isArray(permissionValue) || !permissionValue.every((value) => typeof value === "string")) {
    throw new Error(`Invalid permission data for role "${user.role.name}".`);
  }
  const permissions = permissionValue;
  const [resource, action] = permission.split(":");
  const allowed =
    permissions.includes("*") ||
    permissions.includes(permission) ||
    (action !== "manage" && permissions.includes(`${resource}:manage`));

  if (!allowed) {
    return {
      authorized: false,
      response: NextResponse.json({ error: "You do not have permission to perform this action.", code: "FORBIDDEN" }, { status: 403 }),
    };
  }

  return {
    authorized: true,
    principal: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role.name,
      departmentId: user.departmentId,
      permissions,
    },
  };
}

export async function parseRequestBody<TSchema extends z.ZodType>(
  request: Request,
  schema: TSchema,
): Promise<{ data: z.output<TSchema> } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      response: NextResponse.json({ error: "Request body must be valid JSON.", code: "INVALID_JSON" }, { status: 400 }),
    };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      response: NextResponse.json(
        { error: "Request validation failed.", code: "VALIDATION_ERROR", issues: parsed.error.issues },
        { status: 400 },
      ),
    };
  }

  return { data: parsed.data };
}

export function parseQuery<TSchema extends z.ZodType>(
  request: Request,
  schema: TSchema,
): { data: z.output<TSchema> } | { response: NextResponse } {
  const searchParams = new URL(request.url).searchParams;
  const parsed = schema.safeParse(Object.fromEntries(searchParams.entries()));
  if (!parsed.success) {
    return {
      response: NextResponse.json(
        { error: "Query validation failed.", code: "VALIDATION_ERROR", issues: parsed.error.issues },
        { status: 400 },
      ),
    };
  }

  return { data: parsed.data };
}

export function serializeAuditValue(value: unknown): Prisma.InputJsonValue {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new Error("Audit values must be JSON serializable.");
  }
  return JSON.parse(serialized) as Prisma.InputJsonValue;
}

export async function auditedMutation<T>(
  actorId: string,
  action: string,
  entityType: string,
  operation: (transaction: Prisma.TransactionClient) => Promise<{
    id: string;
    result: T;
    before?: unknown;
    after?: unknown;
  }>,
): Promise<T> {
  return prisma.$transaction(async (transaction) => {
    const mutation = await operation(transaction);
    await transaction.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId: mutation.id,
        ...(mutation.before !== undefined ? { before: serializeAuditValue(mutation.before) } : {}),
        ...(mutation.after !== undefined ? { after: serializeAuditValue(mutation.after) } : {}),
      },
    });
    return mutation.result;
  });
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return NextResponse.json({ error: "The requested record was not found.", code: "NOT_FOUND" }, { status: 404 });
    }
    if (error.code === "P2002") {
      return NextResponse.json({ error: "A record with that unique value already exists.", code: "CONFLICT" }, { status: 409 });
    }
    if (error.code === "P2003") {
      return NextResponse.json({ error: "A referenced record does not exist.", code: "INVALID_REFERENCE" }, { status: 400 });
    }
  }

  console.error("API request failed:", error);
  return NextResponse.json({ error: "An unexpected server error occurred.", code: "INTERNAL_ERROR" }, { status: 500 });
}
