import { MetricType } from "@prisma/client";
import { z } from "zod";

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  actorId: z.string().min(1).max(64).optional(),
  entityType: z.string().trim().min(1).max(120).optional(),
  action: z.string().trim().min(1).max(120).optional(),
  search: z.string().trim().max(200).optional(),
});

export const metricQuerySchema = z.object({
  serverId: z.string().min(1).max(64).optional(),
  applicationId: z.string().min(1).max(64).optional(),
  type: z.nativeEnum(MetricType).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
}).refine(
  (query) => query.serverId !== undefined || query.applicationId !== undefined,
  { message: "A serverId or applicationId is required." },
).refine(
  (query) =>
    query.from === undefined ||
    query.to === undefined ||
    new Date(query.from).getTime() <= new Date(query.to).getTime(),
  { message: "The from date must be earlier than or equal to the to date." },
);

export const notificationUpdateSchema = z.object({
  isRead: z.boolean(),
});
