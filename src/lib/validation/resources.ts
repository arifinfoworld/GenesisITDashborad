import {
  ApplicationStatus,
  AlertMetric,
  AlertOperator,
  AssetStatus,
  AssetType,
  CloudServiceCategory,
  IncidentSeverity,
  ReportFormat,
  ReportFrequency,
  ServerStatus,
  TicketPriority,
} from "@prisma/client";
import { z } from "zod";
import { listQuerySchema } from "@/lib/validation/common";

const nullableId = z.string().min(1).max(64).nullable().optional();
const optionalDate = z.string().datetime().nullable().optional();

export const serverListQuerySchema = listQuerySchema.extend({
  status: z.nativeEnum(ServerStatus).optional(),
  environment: z.string().max(80).optional(),
  sortBy: z.enum(["hostname", "status", "uptimePercent", "createdAt"]).default("hostname"),
});
export const serverCreateSchema = z.object({
  hostname: z.string().trim().min(1).max(255),
  environment: z.string().trim().min(1).max(80),
  location: z.string().trim().min(1).max(120),
  operatingSystem: z.string().trim().min(1).max(120),
  status: z.nativeEnum(ServerStatus).default(ServerStatus.ONLINE),
  uptimePercent: z.number().min(0).max(100).default(100),
});
export const serverUpdateSchema = serverCreateSchema.partial();

export const applicationListQuerySchema = listQuerySchema.extend({
  status: z.nativeEnum(ApplicationStatus).optional(),
  departmentId: z.string().min(1).max(64).optional(),
  sortBy: z.enum(["name", "status", "healthScore", "createdAt"]).default("name"),
});
export const applicationCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.nativeEnum(ApplicationStatus).default(ApplicationStatus.HEALTHY),
  healthScore: z.number().min(0).max(100).default(100),
  ownerId: nullableId,
  departmentId: nullableId,
});
export const applicationUpdateSchema = applicationCreateSchema.partial();

export const assetListQuerySchema = listQuerySchema.extend({
  type: z.nativeEnum(AssetType).optional(),
  status: z.nativeEnum(AssetStatus).optional(),
  departmentId: z.string().min(1).max(64).optional(),
  sortBy: z.enum(["name", "assetTag", "status", "warrantyExpiry", "createdAt"]).default("assetTag"),
});
export const assetCreateSchema = z.object({
  assetTag: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  type: z.nativeEnum(AssetType),
  manufacturer: z.string().trim().max(120).nullable().optional(),
  model: z.string().trim().max(120).nullable().optional(),
  serialNumber: z.string().trim().max(120).nullable().optional(),
  status: z.nativeEnum(AssetStatus).default(AssetStatus.IN_STOCK),
  purchaseDate: optionalDate,
  warrantyExpiry: optionalDate,
  purchaseCost: z.number().min(0).max(1_000_000_000).nullable().optional(),
  assignedToId: nullableId,
  departmentId: nullableId,
});
export const assetUpdateSchema = assetCreateSchema.partial();

export const incidentListQuerySchema = listQuerySchema.extend({
  severity: z.nativeEnum(IncidentSeverity).optional(),
  sortBy: z.enum(["startedAt", "severity", "createdAt"]).default("startedAt"),
});
export const incidentCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(10000),
  severity: z.nativeEnum(IncidentSeverity),
  startedAt: z.string().datetime().optional(),
  resolvedAt: optionalDate,
  ticketId: nullableId,
  applicationId: nullableId,
  serverId: nullableId,
});
export const incidentUpdateSchema = incidentCreateSchema.partial();

export const reportListQuerySchema = listQuerySchema.extend({
  frequency: z.nativeEnum(ReportFrequency).optional(),
  sortBy: z.enum(["name", "createdAt", "nextRunAt"]).default("createdAt"),
});
export const reportCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  format: z.nativeEnum(ReportFormat),
  frequency: z.nativeEnum(ReportFrequency).default(ReportFrequency.ON_DEMAND),
  filters: z.record(z.string(), z.unknown()).nullable().optional(),
  recipients: z.array(z.string().email()).max(100).nullable().optional(),
  nextRunAt: optionalDate,
});
export const reportUpdateSchema = reportCreateSchema.partial();

export const cloudCostListQuerySchema = listQuerySchema.extend({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  serviceId: z.string().min(1).max(64).optional(),
  sortBy: z.enum(["year", "month", "budget", "actual", "createdAt"]).default("year"),
});
export const cloudCostCreateSchema = z.object({
  serviceId: z.string().min(1).max(64),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  budget: z.number().min(0).max(1_000_000_000),
  actual: z.number().min(0).max(1_000_000_000),
  currency: z.string().trim().length(3).default("USD"),
});
export const cloudCostUpdateSchema = cloudCostCreateSchema.partial();

export const cloudServiceListQuerySchema = listQuerySchema.extend({
  category: z.nativeEnum(CloudServiceCategory).optional(),
  provider: z.string().max(120).optional(),
  sortBy: z.enum(["name", "provider", "category", "createdAt"]).default("name"),
});
export const cloudServiceCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  provider: z.string().trim().min(1).max(120),
  category: z.nativeEnum(CloudServiceCategory),
  region: z.string().trim().min(1).max(120),
});
export const cloudServiceUpdateSchema = cloudServiceCreateSchema.partial();

export const departmentListQuerySchema = listQuerySchema.extend({
  sortBy: z.enum(["name", "code", "createdAt"]).default("name"),
});
export const departmentCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().min(2).max(12).regex(/^[A-Z0-9_-]+$/),
  description: z.string().trim().max(1000).nullable().optional(),
});
export const departmentUpdateSchema = departmentCreateSchema.partial();

export const roleListQuerySchema = listQuerySchema.extend({
  sortBy: z.enum(["name", "createdAt"]).default("name"),
});
export const roleCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(1).max(500),
  permissions: z.array(z.string().trim().min(1).max(120)).max(100),
});
export const roleUpdateSchema = roleCreateSchema.partial();

export const userListQuerySchema = listQuerySchema.extend({
  roleId: z.string().min(1).max(64).optional(),
  departmentId: z.string().min(1).max(64).optional(),
  isActive: z.enum(["true", "false"]).optional(),
  sortBy: z.enum(["name", "email", "createdAt"]).default("name"),
});
export const userCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  roleId: z.string().min(1).max(64),
  departmentId: nullableId,
});
export const userUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  email: z.string().trim().email().max(254).optional(),
  password: z.string().min(12).max(128).optional(),
  roleId: z.string().min(1).max(64).optional(),
  departmentId: nullableId,
  isActive: z.boolean().optional(),
});

export const slaPolicyListQuerySchema = listQuerySchema.extend({
  priority: z.nativeEnum(TicketPriority).optional(),
  isActive: z.enum(["true", "false"]).optional(),
  sortBy: z.enum(["priority", "name", "createdAt"]).default("priority"),
});
export const slaPolicyCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  priority: z.nativeEnum(TicketPriority),
  responseTimeMinutes: z.number().int().min(1).max(1_000_000),
  resolutionTimeMinutes: z.number().int().min(1).max(1_000_000),
  isActive: z.boolean().default(true),
});
export const slaPolicyUpdateSchema = slaPolicyCreateSchema.partial();

export const alertRuleListQuerySchema = listQuerySchema.extend({
  metric: z.nativeEnum(AlertMetric).optional(),
  isEnabled: z.enum(["true", "false"]).optional(),
  sortBy: z.enum(["name", "metric", "createdAt"]).default("name"),
});
export const alertRuleCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  metric: z.nativeEnum(AlertMetric),
  operator: z.nativeEnum(AlertOperator),
  threshold: z.number().finite(),
  isEnabled: z.boolean().default(true),
});
export const alertRuleUpdateSchema = alertRuleCreateSchema.partial();

export const dashboardThresholdListQuerySchema = listQuerySchema.extend({
  sortBy: z.enum(["metric", "updatedAt"]).default("metric"),
});
const dashboardThresholdSchema = z.object({
  metric: z.string().trim().min(1).max(120),
  greenThreshold: z.number().min(0).max(100),
  amberThreshold: z.number().min(0).max(100),
});
export const dashboardThresholdCreateSchema = dashboardThresholdSchema.refine(
  (threshold) => threshold.greenThreshold >= threshold.amberThreshold,
  {
    message: "Green threshold must be greater than or equal to amber threshold.",
  },
);
export const dashboardThresholdUpdateSchema = dashboardThresholdSchema.partial().refine(
  (threshold) =>
    threshold.greenThreshold === undefined ||
    threshold.amberThreshold === undefined ||
    threshold.greenThreshold >= threshold.amberThreshold,
  { message: "Green threshold must be greater than or equal to amber threshold." },
);
