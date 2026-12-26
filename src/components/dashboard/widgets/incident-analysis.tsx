"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

const colors: Record<string, string> = {
  LOW: "#2F80ED",
  MEDIUM: "#F2994A",
  HIGH: "#F97316",
  CRITICAL: "#EB5757",
};

export function IncidentAnalysis({
  data,
}: {
  data: DashboardResponse["incidentAnalysis"];
}) {
  const chartData = data.map((item) => ({
    ...item,
    label: item.severity[0] + item.severity.slice(1).toLowerCase(),
  }));
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Incident Analysis</CardTitle>
          <CardDescription className="mt-1">Incident volume by severity</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="h-[270px] px-2 pb-3 pt-2">
        {chartData.some((item) => item.count > 0) ? (
          <ResponsiveContainer height="100%" width="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="currentColor" strokeDasharray="3 3" vertical={false} opacity={0.12} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }} />
              <Bar dataKey="count" name="Incidents" radius={[5, 5, 0, 0]} maxBarSize={54}>
                {chartData.map((item) => <Cell fill={colors[item.severity]} key={item.severity} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">No incidents for this period.</div>
        )}
      </CardContent>
    </Card>
  );
}
