"use client";

import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api/client";

type CapacityPoint = {
  date: string;
  cpu: number | null;
  ram: number | null;
  disk: number | null;
  network: number | null;
};
type CapacityResponse = { data: CapacityPoint[]; unit: { utilization: string; network: string } };

function TrendCard({
  title,
  description,
  data,
  lines,
  unit,
  area = false,
}: {
  title: string;
  description: string;
  data: (CapacityPoint & { label: string })[];
  lines: { key: keyof CapacityPoint; name: string; color: string }[];
  unit: string;
  area?: boolean;
}) {
  const Chart = area ? AreaChart : LineChart;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription className="mt-1">{description}</CardDescription>
        </div>
        <span className="text-[10px] text-slate-400">{unit}</span>
      </CardHeader>
      <CardContent className="h-[280px] px-2 pb-3 pt-2">
        {data.some((item) => lines.some((line) => item[line.key] !== null)) ? (
          <ResponsiveContainer height="100%" width="100%">
            <Chart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="currentColor" strokeDasharray="3 3" vertical={false} opacity={0.12} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} minTickGap={22} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} unit={unit === "%" ? "%" : ""} />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }}
                formatter={(value) => [typeof value === "number" ? `${value.toFixed(1)} ${unit}` : "No data"]}
              />
              {lines.map((line) => area ? (
                <Area
                  connectNulls
                  dataKey={line.key}
                  key={line.key}
                  name={line.name}
                  stroke={line.color}
                  fill={line.color}
                  fillOpacity={0.14}
                  strokeWidth={2}
                  type="monotone"
                />
              ) : (
                <Line
                  connectNulls
                  dataKey={line.key}
                  dot={false}
                  key={line.key}
                  name={line.name}
                  stroke={line.color}
                  strokeWidth={2}
                  type="monotone"
                />
              ))}
            </Chart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">No measurements in the last 30 days.</div>
        )}
      </CardContent>
    </Card>
  );
}

export function CapacityPlanning() {
  const query = useQuery({
    queryKey: ["capacity", "30-days"],
    queryFn: () => apiFetch<CapacityResponse>("/api/capacity"),
    refetchInterval: 30_000,
  });
  if (query.isLoading) {
    return (
      <main className="grid gap-5 p-4 md:grid-cols-2 md:p-8">
        {Array.from({ length: 3 }, (_, index) => <Skeleton className="h-[350px]" key={index} />)}
      </main>
    );
  }
  if (query.error) {
    return (
      <main className="p-4 md:p-8">
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm font-semibold">Capacity data is unavailable.</p>
            <p className="mt-1 text-xs text-slate-500">{query.error instanceof Error ? query.error.message : "Please try again."}</p>
          </CardContent>
        </Card>
      </main>
    );
  }

  const data = (query.data?.data ?? []).map((point) => ({
    ...point,
    label: format(parseISO(point.date), "MMM d"),
  }));
  return (
    <main className="grid gap-5 p-4 md:grid-cols-2 md:p-8">
      <TrendCard
        data={data}
        description="Daily average processor and memory utilization"
        lines={[
          { key: "cpu", name: "CPU", color: "#2F80ED" },
          { key: "ram", name: "RAM", color: "#27AE60" },
        ]}
        title="Compute Capacity"
        unit={query.data?.unit.utilization ?? "%"}
      />
      <TrendCard
        area
        data={data}
        description="Daily average storage utilization"
        lines={[{ key: "disk", name: "Disk", color: "#F2994A" }]}
        title="Storage Capacity"
        unit={query.data?.unit.utilization ?? "%"}
      />
      <TrendCard
        area
        data={data}
        description="Daily average network throughput"
        lines={[{ key: "network", name: "Network", color: "#8B5CF6" }]}
        title="Bandwidth"
        unit={query.data?.unit.network ?? "Mbps"}
      />
    </main>
  );
}
