import { AssetStatus, TicketStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { calculateDashboardKpis } from "../src/lib/dashboard/kpis";

describe("calculateDashboardKpis", () => {
  it("calculates availability, open work, SLA, utilization, assets, and resolution time", () => {
    const createdAt = new Date("2026-01-01T10:00:00.000Z");
    const kpis = calculateDashboardKpis({
      tickets: [
        {
          status: TicketStatus.RESOLVED,
          createdAt,
          firstResponseAt: new Date("2026-01-01T10:10:00.000Z"),
          resolvedAt: new Date("2026-01-01T12:00:00.000Z"),
          slaPolicy: { responseTimeMinutes: 30, resolutionTimeMinutes: 180 },
        },
        {
          status: TicketStatus.CLOSED,
          createdAt,
          firstResponseAt: new Date("2026-01-01T11:00:00.000Z"),
          resolvedAt: new Date("2026-01-01T18:00:00.000Z"),
          slaPolicy: { responseTimeMinutes: 30, resolutionTimeMinutes: 180 },
        },
        {
          status: TicketStatus.IN_PROGRESS,
          createdAt,
          firstResponseAt: null,
          resolvedAt: null,
          slaPolicy: { responseTimeMinutes: 30, resolutionTimeMinutes: 180 },
        },
      ],
      serverUptime: [99, 97],
      utilizationMetrics: [
        { type: "CPU", value: 70 },
        { type: "RAM", value: 50 },
      ],
      assets: [
        { status: AssetStatus.IN_USE },
        { status: AssetStatus.IN_STOCK },
        { status: AssetStatus.IN_REPAIR },
      ],
    });

    expect(kpis).toEqual({
      systemAvailability: 98,
      totalOpenTickets: 1,
      slaCompliance: 50,
      cloudUtilization: 60,
      assetHealth: 66.7,
      averageResolutionHours: 5,
    });
  });

  it("returns null for metrics that have no source records", () => {
    const kpis = calculateDashboardKpis({
      tickets: [],
      serverUptime: [],
      utilizationMetrics: [],
      assets: [],
    });

    expect(kpis).toEqual({
      systemAvailability: null,
      totalOpenTickets: 0,
      slaCompliance: null,
      cloudUtilization: null,
      assetHealth: null,
      averageResolutionHours: null,
    });
  });
});
