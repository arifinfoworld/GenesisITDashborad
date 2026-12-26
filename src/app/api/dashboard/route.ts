import {
  ApplicationStatus,
  AssetStatus,
  IncidentSeverity,
  MetricType,
  TicketPriority,
  TicketStatus,
  TicketType,
  type Prisma,
} from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { handleApiError, parseQuery, requirePermission } from "@/lib/api/http";
import { calculateDashboardKpis } from "@/lib/dashboard/kpis";
import { prisma } from "@/lib/prisma";
import { dashboardFilterSchema } from "@/lib/validation/dashboard";

const severityByPriority: Record<TicketPriority, IncidentSeverity> = {
  [TicketPriority.LOW]: IncidentSeverity.LOW,
  [TicketPriority.MEDIUM]: IncidentSeverity.MEDIUM,
  [TicketPriority.HIGH]: IncidentSeverity.HIGH,
  [TicketPriority.CRITICAL]: IncidentSeverity.CRITICAL,
};
const infrastructureMetricTypes = [
  MetricType.CPU,
  MetricType.RAM,
  MetricType.DISK,
  MetricType.NETWORK,
] as const;

function getDateRange(year?: number, month?: number) {
  const now = new Date();
  if (month !== undefined) {
    const selectedYear = year ?? now.getFullYear();
    return {
      start: new Date(Date.UTC(selectedYear, month - 1, 1)),
      end: new Date(Date.UTC(selectedYear, month, 1)),
    };
  }
  if (year !== undefined) {
    return {
      start: new Date(Date.UTC(year, 0, 1)),
      end: new Date(Date.UTC(year + 1, 0, 1)),
    };
  }
  return {
    start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
    end: now,
  };
}

function isSlaCompliant(ticket: {
  createdAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  slaPolicy: { responseTimeMinutes: number; resolutionTimeMinutes: number } | null;
}) {
  if (!ticket.firstResponseAt || !ticket.resolvedAt || !ticket.slaPolicy) {
    return false;
  }
  const responseMinutes = (ticket.firstResponseAt.getTime() - ticket.createdAt.getTime()) / 60_000;
  const resolutionMinutes = (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) / 60_000;
  return (
    responseMinutes <= ticket.slaPolicy.responseTimeMinutes &&
    resolutionMinutes <= ticket.slaPolicy.resolutionTimeMinutes
  );
}

export async function GET(request: NextRequest) {
  try {
    const authorization = await requirePermission("dashboard:read");
    if (!authorization.authorized) return authorization.response;

    const parsed = parseQuery(request, dashboardFilterSchema);
    if ("response" in parsed) return parsed.response;

    const filters = parsed.data;
    const { start, end } = getDateRange(filters.year, filters.month);
    const ticketWhere: Prisma.TicketWhereInput = {
      createdAt: { gte: start, lt: end },
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
    };
    const incidentWhere: Prisma.IncidentWhereInput = {
      startedAt: { gte: start, lt: end },
      ...(filters.priority ? { severity: severityByPriority[filters.priority] } : {}),
      ...(filters.departmentId
        ? {
            reporter: { departmentId: filters.departmentId },
          }
        : {}),
    };
    const costYear = filters.year ?? new Date().getFullYear();

    const [
      tickets,
      performanceTickets,
      servers,
      metrics,
      applications,
      assets,
      cloudCosts,
      incidents,
      dashboardThresholds,
    ] = await Promise.all([
      prisma.ticket.findMany({
        where: ticketWhere,
        select: {
          id: true,
          ticketNumber: true,
          title: true,
          type: true,
          status: true,
          priority: true,
          createdAt: true,
          firstResponseAt: true,
          resolvedAt: true,
          requester: { select: { name: true } },
          assignee: { select: { name: true } },
          slaPolicy: { select: { responseTimeMinutes: true, resolutionTimeMinutes: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.ticket.findMany({
        where: {
          OR: [
            { createdAt: { gte: start, lt: end } },
            { resolvedAt: { gte: start, lt: end } },
          ],
          ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
          ...(filters.priority ? { priority: filters.priority } : {}),
        },
        select: { createdAt: true, resolvedAt: true },
      }),
      prisma.server.findMany({ select: { uptimePercent: true } }),
      prisma.metric.findMany({
        where: {
          serverId: { not: null },
          type: { in: [MetricType.CPU, MetricType.RAM, MetricType.DISK, MetricType.NETWORK] },
          recordedAt: { gte: start, lt: end },
        },
        select: { type: true, value: true },
      }),
      prisma.application.findMany({
        where: filters.departmentId ? { departmentId: filters.departmentId } : {},
        select: { id: true, name: true, status: true, healthScore: true },
        orderBy: { name: "asc" },
      }),
      prisma.asset.findMany({
        where: filters.departmentId ? { departmentId: filters.departmentId } : {},
        select: { status: true },
      }),
      prisma.cloudCost.findMany({
        where: {
          year: costYear,
          ...(filters.month ? { month: filters.month } : {}),
        },
        include: { service: { select: { id: true, name: true, category: true } } },
        orderBy: [{ year: "asc" }, { month: "asc" }],
      }),
      prisma.incident.findMany({
        where: incidentWhere,
        include: {
          application: { select: { name: true } },
          server: { select: { hostname: true } },
          ticket: { select: { ticketNumber: true } },
        },
        orderBy: { startedAt: "desc" },
        take: 100,
      }),
      prisma.dashboardThreshold.findMany({
        select: { metric: true, greenThreshold: true, amberThreshold: true },
      }),
    ]);

    const kpis = calculateDashboardKpis({
      tickets,
      serverUptime: servers.map((server) => server.uptimePercent),
      utilizationMetrics: metrics.filter(
        (metric): metric is (typeof metric & { type: typeof MetricType.CPU | typeof MetricType.RAM }) =>
          metric.type === MetricType.CPU || metric.type === MetricType.RAM,
      ),
      assets,
    });

    const statusCounts = Object.values(TicketStatus).map((status) => ({
      status,
      count: tickets.filter((ticket) => ticket.status === status).length,
    }));
    const serviceRequestCounts = Object.values(TicketStatus).map((status) => ({
      status,
      count: tickets.filter(
        (ticket) => ticket.type === TicketType.SERVICE_REQUEST && ticket.status === status,
      ).length,
    }));
    const applicationPortfolio = Object.values(ApplicationStatus).map((status) => ({
      status,
      count: applications.filter((application) => application.status === status).length,
    }));
    const assetStatusCounts = Object.values(AssetStatus).map((status) => ({
      status,
      count: assets.filter((asset) => asset.status === status).length,
    }));
    const incidentAnalysis = Object.values(IncidentSeverity).map((severity) => ({
      severity,
      count: incidents.filter((incident) => incident.severity === severity).length,
    }));
    const cloudCostByService = Array.from(
      cloudCosts.reduce((services, cost) => {
        const current = services.get(cost.service.id) ?? {
          serviceId: cost.service.id,
          service: cost.service.name,
          category: cost.service.category,
          budget: 0,
          actual: 0,
        };
        current.budget += Number(cost.budget);
        current.actual += Number(cost.actual);
        services.set(cost.service.id, current);
        return services;
      }, new Map<string, { serviceId: string; service: string; category: string; budget: number; actual: number }>()),
    ).map(([, cost]) => ({
      ...cost,
      variance: cost.actual - cost.budget,
      variancePercent: cost.budget ? ((cost.actual - cost.budget) / cost.budget) * 100 : null,
    }));
    const thresholdDefaults = { greenThreshold: 95, amberThreshold: 85 };
    const getThresholds = (metric: string) => {
      const configured = dashboardThresholds.find((threshold) => threshold.metric === metric);
      return configured
        ? { greenThreshold: configured.greenThreshold, amberThreshold: configured.amberThreshold }
        : thresholdDefaults;
    };

    const performanceByDay = new Map<string, { date: string; opened: number; resolved: number }>();
    for (const ticket of performanceTickets) {
      const day = ticket.createdAt.toISOString().slice(0, 10);
      const current = performanceByDay.get(day) ?? { date: day, opened: 0, resolved: 0 };
      if (ticket.createdAt >= start && ticket.createdAt < end) current.opened += 1;
      performanceByDay.set(day, current);
      if (ticket.resolvedAt && ticket.resolvedAt >= start && ticket.resolvedAt < end) {
        const resolvedDay = ticket.resolvedAt.toISOString().slice(0, 10);
        const resolvedBucket =
          performanceByDay.get(resolvedDay) ?? { date: resolvedDay, opened: 0, resolved: 0 };
        resolvedBucket.resolved += 1;
        performanceByDay.set(resolvedDay, resolvedBucket);
      }
    }

    const slaHeatmap = Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dayOfWeek],
      priorities: Object.values(TicketPriority).map((priority) => {
        const matching = tickets.filter(
          (ticket) => ticket.priority === priority && ticket.createdAt.getUTCDay() === dayOfWeek,
        );
        const evaluated = matching.filter((ticket) => ticket.resolvedAt);
        const compliant = evaluated.filter(isSlaCompliant).length;
        return {
          priority,
          total: evaluated.length,
          compliance: evaluated.length ? (compliant / evaluated.length) * 100 : null,
        };
      }),
    }));

    return NextResponse.json({
      filters: { ...filters, start: start.toISOString(), end: end.toISOString() },
      kpis,
      thresholds: {
        availability: getThresholds("availability"),
        slaCompliance: getThresholds("slaCompliance"),
        cloudUtilization: getThresholds("cloudUtilization"),
        assetHealth: getThresholds("assetHealth"),
      },
      serviceAvailability: applications.map((application) => ({
        id: application.id,
        name: application.name,
        healthScore: application.healthScore,
        status: application.status,
      })),
      serviceDeskPerformance: Array.from(performanceByDay.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
      infrastructure: {
        metrics: infrastructureMetricTypes.map((type) => {
          const values = metrics.filter((metric) => metric.type === type).map((metric) => metric.value);
          return {
            type,
            value: values.length ? values.reduce((total, value) => total + value, 0) / values.length : null,
            unit: type === MetricType.NETWORK ? "Mbps" : "%",
          };
        }),
      },
      applicationPortfolio,
      assetStatusCounts,
      cloudCostByService,
      serviceRequestCounts,
      statusCounts,
      slaHeatmap,
      incidentAnalysis,
      recentIncidents: incidents.slice(0, 10),
      recentTickets: tickets.slice(0, 10),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
