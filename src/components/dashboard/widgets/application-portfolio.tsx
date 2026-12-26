"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

const colors: Record<string, string> = {
  HEALTHY: "#27AE60",
  WARNING: "#F2994A",
  CRITICAL: "#EB5757",
};

export function ApplicationPortfolio({
  data,
}: {
  data: DashboardResponse["applicationPortfolio"];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Application Portfolio</CardTitle>
          <CardDescription className="mt-1">Health status across managed applications</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-[245px] items-center justify-center gap-5 pt-1">
        {total ? (
          <>
            <div className="relative h-[210px] w-[210px] shrink-0">
              <ResponsiveContainer height="100%" width="100%">
                <PieChart>
                  <Pie data={data} dataKey="count" nameKey="status" innerRadius={62} outerRadius={88} paddingAngle={4} stroke="none">
                    {data.map((entry) => <Cell fill={colors[entry.status]} key={entry.status} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{total}</span>
                <span className="text-[10px] text-slate-500">Applications</span>
              </div>
            </div>
            <ul className="space-y-4">
              {data.map((item) => (
                <li className="flex items-center gap-2.5 text-xs" key={item.status}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors[item.status] }} />
                  <span className="min-w-[70px] text-slate-500">{item.status[0] + item.status.slice(1).toLowerCase()}</span>
                  <span className="font-semibold tabular-nums">{item.count}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="text-sm text-slate-500">No application records for this department.</div>
        )}
      </CardContent>
    </Card>
  );
}
