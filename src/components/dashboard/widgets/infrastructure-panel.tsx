"use client";

import { RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const colors: Record<string, string> = {
  CPU: "#2F80ED",
  RAM: "#27AE60",
  DISK: "#F2994A",
  NETWORK: "#8B5CF6",
};

function Gauge({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  const normalized = value === null ? 0 : Math.min(Math.max(value, 0), 100);
  const color = colors[label] ?? "#2F80ED";
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-28 w-full max-w-[150px]">
        <ResponsiveContainer height="100%" width="100%">
          <RadialBarChart
            data={[{ name: label, value: normalized, fill: color }]}
            cx="50%"
            cy="54%"
            innerRadius="72%"
            outerRadius="95%"
            barSize={9}
            startAngle={90}
            endAngle={-270}
          >
            <RadialBar background dataKey="value" cornerRadius={8} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className="text-lg font-bold tabular-nums">
            {value === null ? "—" : `${Math.round(value)}${unit === "%" ? "%" : ` ${unit}`}`}
          </span>
          <span className="text-[9px] text-slate-400">
            {value === null ? "No data" : unit === "%" ? "Utilization" : "Throughput"}
          </span>
        </div>
      </div>
      <span className="mt-1 text-xs font-semibold">{label}</span>
    </div>
  );
}

export function InfrastructurePanel({
  data,
}: {
  data: { type: string; value: number | null; unit: string }[];
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Infrastructure Health</CardTitle>
          <CardDescription className="mt-1">Average host utilization</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
        {data.map((metric) => (
          <Gauge key={metric.type} label={metric.type} unit={metric.unit} value={metric.value} />
        ))}
      </CardContent>
    </Card>
  );
}
