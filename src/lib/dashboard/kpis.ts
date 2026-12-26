import {
  AssetStatus,
  TicketStatus,
} from "@prisma/client";

type KpiTicket = {
  status: TicketStatus;
  createdAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  slaPolicy: {
    responseTimeMinutes: number;
    resolutionTimeMinutes: number;
  } | null;
};

type KpiMetric = {
  type: "CPU" | "RAM";
  value: number;
};

type DashboardKpiInput = {
  tickets: KpiTicket[];
  serverUptime: number[];
  utilizationMetrics: KpiMetric[];
  assets: { status: AssetStatus }[];
};

export type DashboardKpis = {
  systemAvailability: number | null;
  totalOpenTickets: number;
  slaCompliance: number | null;
  cloudUtilization: number | null;
  assetHealth: number | null;
  averageResolutionHours: number | null;
};

function average(values: number[]): number | null {
  return values.length === 0
    ? null
    : values.reduce((total, value) => total + value, 0) / values.length;
}

function percent(value: number | null): number | null {
  return value === null ? null : Math.round(value * 10) / 10;
}

export function calculateDashboardKpis(input: DashboardKpiInput): DashboardKpis {
  const resolvedTickets = input.tickets.filter(
    (ticket) => ticket.resolvedAt && ticket.slaPolicy,
  );
  const slaCompliance = resolvedTickets.length
    ? (resolvedTickets.filter((ticket) => {
        const policy = ticket.slaPolicy;
        const resolvedAt = ticket.resolvedAt;
        if (!policy || !resolvedAt || !ticket.firstResponseAt) {
          return false;
        }

        const responseMinutes =
          (ticket.firstResponseAt.getTime() - ticket.createdAt.getTime()) / 60_000;
        const resolutionMinutes =
          (resolvedAt.getTime() - ticket.createdAt.getTime()) / 60_000;

        return (
          responseMinutes <= policy.responseTimeMinutes &&
          resolutionMinutes <= policy.resolutionTimeMinutes
        );
      }).length /
        resolvedTickets.length) *
      100
    : null;

  const resolutionHours = input.tickets.flatMap((ticket) =>
    ticket.resolvedAt
      ? [(ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) / 3_600_000]
      : [],
  );
  const healthyAssetCount = input.assets.filter(
    (asset) => asset.status === AssetStatus.IN_USE || asset.status === AssetStatus.IN_STOCK,
  ).length;

  return {
    systemAvailability: percent(average(input.serverUptime)),
    totalOpenTickets: input.tickets.filter(
      (ticket) => ticket.status !== TicketStatus.RESOLVED && ticket.status !== TicketStatus.CLOSED,
    ).length,
    slaCompliance: percent(slaCompliance),
    cloudUtilization: percent(average(input.utilizationMetrics.map((metric) => metric.value))),
    assetHealth: input.assets.length
      ? percent((healthyAssetCount / input.assets.length) * 100)
      : null,
    averageResolutionHours: percent(average(resolutionHours)),
  };
}
