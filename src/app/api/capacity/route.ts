import { MetricType, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requirePermission } from "@/lib/api/http";
import { prisma } from "@/lib/prisma";

const capacityTypes = [MetricType.CPU, MetricType.RAM, MetricType.DISK, MetricType.NETWORK] as const;

export async function GET() {
  try {
    const authorization = await requirePermission("infrastructure:read");
    if (!authorization.authorized) return authorization.response;

    const now = new Date();
    const start = new Date(now);
    start.setUTCDate(start.getUTCDate() - 29);
    start.setUTCHours(0, 0, 0, 0);

    const metrics = await prisma.$queryRaw<{ date: Date; type: MetricType; average: number }[]>`
      SELECT DATE_TRUNC('day', "recordedAt") AS "date", "type", AVG("value") AS "average"
      FROM "Metric"
      WHERE "serverId" IS NOT NULL
        AND "type" IN (${Prisma.join(capacityTypes)})
        AND "recordedAt" >= ${start}
        AND "recordedAt" <= ${now}
      GROUP BY 1, 2
      ORDER BY 1 ASC
    `;
    const daily = new Map<string, Partial<Record<MetricType, number>>>();
    for (const metric of metrics) {
      const date = metric.date.toISOString().slice(0, 10);
      const day = daily.get(date) ?? {};
      day[metric.type] = metric.average;
      daily.set(date, day);
    }

    const series = Array.from({ length: 30 }, (_, offset) => {
      const date = new Date(start);
      date.setUTCDate(date.getUTCDate() + offset);
      const key = date.toISOString().slice(0, 10);
      const day = daily.get(key) ?? {};
      return {
        date: key,
        cpu: day[MetricType.CPU] ?? null,
        ram: day[MetricType.RAM] ?? null,
        disk: day[MetricType.DISK] ?? null,
        network: day[MetricType.NETWORK] ?? null,
      };
    });

    return NextResponse.json({ data: series, unit: { utilization: "%", network: "Mbps" } });
  } catch (error) {
    return handleApiError(error);
  }
}
