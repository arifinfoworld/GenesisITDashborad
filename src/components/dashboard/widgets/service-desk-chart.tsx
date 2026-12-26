"use client";

import { format, parseISO } from "date-fns";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

export function ServiceDeskChart({
  data,
}: {
  data: DashboardResponse["serviceDeskPerformance"];
}) {
  const chartData = data.map((item) => ({
    ...item,
    dayLabel: format(parseISO(item.date), "MMM d"),
  }));
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Service Desk Performance</CardTitle>
          <CardDescription className="mt-1">Tickets opened and resolved by day</CardDescription>
        </div>
        <div aria-label="Legend" className="flex items-center gap-3 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-accent" /> Opened</span>
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-success" /> Resolved</span>
        </div>
      </CardHeader>
      <CardContent className="h-[270px] px-2 pb-3 pt-2">
        {chartData.length ? (
          <ResponsiveContainer height="100%" width="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="currentColor" strokeDasharray="3 3" vertical={false} opacity={0.12} />
              <XAxis dataKey="dayLabel" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} minTickGap={20} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }}
                labelStyle={{ fontWeight: 600 }}
              />
              <Bar dataKey="opened" fill="#2F80ED" radius={[4, 4, 0, 0]} maxBarSize={20} />
              <Line dataKey="resolved" stroke="#27AE60" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">No ticket activity for this period.</div>
        )}
      </CardContent>
    </Card>
  );
}
