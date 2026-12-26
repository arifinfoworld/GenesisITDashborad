import { createHash, timingSafeEqual } from "node:crypto";
import {
  AlertMetric,
  AlertOperator,
  MetricType,
  NotificationType,
  Prisma,
  ReportFrequency,
} from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { calculateDashboardKpis } from "@/lib/dashboard/kpis";
import {
  ApiError,
  handleApiError,
  serializeAuditValue,
} from "@/lib/api/http";
import { prisma } from "@/lib/prisma";

const alertMetrics = [MetricType.CPU, MetricType.RAM, MetricType.DISK] as const;
const alertWindowMs = 15 * 60_000;
const alertCooldownMs = 60 * 60_000;

function isAuthorized(request: NextRequest) {
  const expectedSecret = process.env.SCHEDULER_SECRET;
  if (!expectedSecret || expectedSecret.trim().length < 32) {
    throw new ApiError("Scheduled jobs are not configured.", 503, "SCHEDULER_NOT_CONFIGURED");
  }
  const providedSecret = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const expectedDigest = createHash("sha256").update(expectedSecret).digest();
  const providedDigest = createHash("sha256").update(providedSecret).digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

function nextRunAt(frequency: ReportFrequency, scheduledAt: Date, now: Date) {
  const next = new Date(scheduledAt);
  const monthlyDay = next.getUTCDate();
  while (next <= now) {
    if (frequency === ReportFrequency.DAILY) {
      next.setUTCDate(next.getUTCDate() + 1);
    } else if (frequency === ReportFrequency.WEEKLY) {
      next.setUTCDate(next.getUTCDate() + 7);
    } else if (frequency === ReportFrequency.MONTHLY) {
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + 1);
      const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
      next.setUTCDate(Math.min(monthlyDay, lastDay));
    } else {
      break;
    }
  }
  return next;
}

function recipientEmails(value: Prisma.JsonValue | null): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function isBreached(
  value: number,
  operator: AlertOperator,
  threshold: number,
) {
  switch (operator) {
    case AlertOperator.GREATER_THAN:
      return value > threshold;
    case AlertOperator.GREATER_THAN_OR_EQUAL:
      return value >= threshold;
    case AlertOperator.LESS_THAN:
      return value < threshold;
    case AlertOperator.LESS_THAN_OR_EQUAL:
      return value <= threshold;
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json(
        { error: "Invalid scheduler credentials.", code: "UNAUTHORIZED" },
        { status: 401 },
      );
    }

    const now = new Date();
    const metricsStart = new Date(now.getTime() - alertWindowMs);
    const ticketWindowStart = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
    const [
      alertRules,
      tickets,
      metrics,
      cloudCosts,
      applications,
      assets,
      activeUsers,
    ] = await Promise.all([
      prisma.alertRule.findMany({ where: { isEnabled: true } }),
      prisma.ticket.findMany({
        where: { createdAt: { gte: ticketWindowStart } },
        select: {
          status: true,
          createdAt: true,
          firstResponseAt: true,
          resolvedAt: true,
          slaPolicy: { select: { responseTimeMinutes: true, resolutionTimeMinutes: true } },
        },
      }),
      prisma.metric.findMany({
        where: {
          serverId: { not: null },
          type: { in: [...alertMetrics] },
          recordedAt: { gte: metricsStart, lte: now },
        },
        select: { type: true, value: true },
      }),
      prisma.cloudCost.aggregate({
        where: { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 },
        _sum: { budget: true, actual: true },
      }),
      prisma.application.findMany({ select: { healthScore: true } }),
      prisma.asset.findMany({ select: { status: true } }),
      prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, email: true, role: { select: { permissions: true } } },
      }),
    ]);

    const kpis = calculateDashboardKpis({
      tickets,
      serverUptime: [],
      utilizationMetrics: metrics.filter(
        (metric): metric is (typeof metric & { type: typeof MetricType.CPU | typeof MetricType.RAM }) =>
          metric.type === MetricType.CPU || metric.type === MetricType.RAM,
      ),
      assets,
    });
    const metricAverages = new Map<MetricType, number | null>();
    for (const type of alertMetrics) {
      metricAverages.set(type, average(metrics.filter((metric) => metric.type === type).map((metric) => metric.value)));
    }
    const cloudBudget = cloudCosts._sum.budget?.toNumber() ?? 0;
    const cloudActual = cloudCosts._sum.actual?.toNumber() ?? 0;
    const cloudBudgetPercent = cloudBudget > 0 ? (cloudActual / cloudBudget) * 100 : null;
    const applicationHealth = average(applications.map((application) => application.healthScore));
    const systemReaders = activeUsers.filter((user) => {
      const permissions = user.role.permissions;
      return Array.isArray(permissions) && permissions.some((permission) =>
        typeof permission === "string" &&
        (permission === "*" || permission === "dashboard:read" || permission === "dashboard:manage"),
      );
    });

    const computedValues = new Map<AlertMetric, number | null>([
      [AlertMetric.SLA_COMPLIANCE, kpis.slaCompliance],
      [AlertMetric.CPU, metricAverages.get(MetricType.CPU) ?? null],
      [AlertMetric.RAM, metricAverages.get(MetricType.RAM) ?? null],
      [AlertMetric.DISK, metricAverages.get(MetricType.DISK) ?? null],
      [AlertMetric.CLOUD_BUDGET, cloudBudgetPercent],
      [AlertMetric.APPLICATION_HEALTH, applicationHealth],
      [AlertMetric.ASSET_HEALTH, kpis.assetHealth],
    ]);
    const breachedRules = alertRules.flatMap((rule) => {
      const value = computedValues.get(rule.metric) ?? null;
      return value !== null && isBreached(value, rule.operator, rule.threshold)
        ? [{ rule, value }]
        : [];
    });
    const recipients = systemReaders.map((user) => user.id);
    const usersByEmail = new Map(systemReaders.map((user) => [user.email.toLowerCase(), user.id]));
    const dueReports = await prisma.report.findMany({
      where: {
        frequency: { in: [ReportFrequency.DAILY, ReportFrequency.WEEKLY, ReportFrequency.MONTHLY] },
        nextRunAt: { lte: now },
      },
    });

    const result = await prisma.$transaction(async (transaction) => {
      const recentAlertNotifications = recipients.length && breachedRules.length
        ? await transaction.notification.findMany({
            where: {
              userId: { in: recipients },
              title: { in: breachedRules.map(({ rule }) => `Alert: ${rule.name}`) },
              createdAt: { gte: new Date(now.getTime() - alertCooldownMs) },
            },
            select: { userId: true, title: true },
          })
        : [];
      const recentlyNotified = new Set(
        recentAlertNotifications.map((notification) => `${notification.userId}\u0000${notification.title}`),
      );
      const alertNotifications = breachedRules.flatMap(({ rule, value }) =>
        recipients.flatMap((userId) => {
          const title = `Alert: ${rule.name}`;
          if (recentlyNotified.has(`${userId}\u0000${title}`)) return [];
          return [{
            userId,
            title,
            message: `${rule.metric.replaceAll("_", " ")} is ${value.toFixed(1)} (${rule.operator.replaceAll("_", " ").toLowerCase()} ${rule.threshold}).`,
            type: NotificationType.WARNING,
            metadata: {
              alertRuleId: rule.id,
              metric: rule.metric,
              currentValue: value,
              operator: rule.operator,
              threshold: rule.threshold,
            } satisfies Prisma.InputJsonObject,
          }];
        }),
      );
      if (alertNotifications.length) {
        await transaction.notification.createMany({ data: alertNotifications });
      }

      let reportsNotified = 0;
      let reportsRun = 0;
      for (const report of dueReports) {
        const recipientList = recipientEmails(report.recipients);
        const reportUsers = recipientList.flatMap((email) => {
          const userId = usersByEmail.get(email.toLowerCase());
          return userId ? [userId] : [];
        });
        const creatorCanReadNotifications = recipients.includes(report.createdById);
        const targetUserIds = Array.from(new Set(
          reportUsers.length
            ? reportUsers
            : creatorCanReadNotifications
              ? [report.createdById]
              : recipients.slice(0, 1),
        ));
        const nextRun = report.nextRunAt
          ? nextRunAt(report.frequency, report.nextRunAt, now)
          : nextRunAt(report.frequency, now, now);
        const updateResult = await transaction.report.updateMany({
          where: { id: report.id, nextRunAt: { lte: now } },
          data: { lastRunAt: now, nextRunAt: nextRun },
        });
        if (updateResult.count === 0) continue;

        const updatedReport = { ...report, lastRunAt: now, nextRunAt: nextRun };
        await transaction.auditLog.create({
          data: {
            action: "REPORT_SCHEDULED_RUN",
            entityType: "Report",
            entityId: report.id,
            before: serializeAuditValue(report),
            after: serializeAuditValue(updatedReport),
          },
        });
        const notificationRows = targetUserIds.map((userId) => ({
          userId,
          title: `Scheduled report due: ${report.name}`,
          message: `The ${report.frequency.toLowerCase()} ${report.format} report is due. Open Reports to export the current results.`,
          type: NotificationType.INFO,
          metadata: {
            reportId: report.id,
            format: report.format,
            frequency: report.frequency,
            scheduledRunAt: now.toISOString(),
          } satisfies Prisma.InputJsonObject,
        }));
        if (notificationRows.length) {
          await transaction.notification.createMany({ data: notificationRows });
        }
        reportsRun += 1;
        reportsNotified += notificationRows.length;
      }

      return {
        evaluatedRules: alertRules.length,
        breachedRules: breachedRules.length,
        alertNotifications: alertNotifications.length,
        reportsRun,
        reportsNotified,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({ data: result, evaluatedAt: now.toISOString() });
  } catch (error) {
    return handleApiError(error);
  }
}
