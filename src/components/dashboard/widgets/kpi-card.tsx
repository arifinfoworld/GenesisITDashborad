import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

function toneForStatus(value: number | null, greenThreshold: number, amberThreshold: number) {
  if (value === null) return { text: "text-slate-500", line: "#94a3b8", label: "No data" };
  if (value >= greenThreshold) return { text: "text-success", line: "#27AE60", label: "On target" };
  if (value >= amberThreshold) return { text: "text-warning", line: "#F2994A", label: "Needs attention" };
  return { text: "text-danger", line: "#EB5757", label: "Below target" };
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const points = values.slice(-12);
  if (points.length < 2) {
    return <div aria-hidden="true" className="h-8 w-20 border-b border-dashed opacity-50" />;
  }
  const min = Math.min(...points);
  const range = Math.max(...points) - min || 1;
  const coordinates = points
    .map((value, index) => {
      const x = (index / (points.length - 1)) * 100;
      const y = 28 - ((value - min) / range) * 24;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg aria-hidden="true" className="h-8 w-20 overflow-visible" viewBox="0 0 100 32">
      <polyline fill="none" points={coordinates} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  );
}

export function KpiCard({
  icon: Icon,
  label,
  value,
  status,
  sparkline,
  greenThreshold,
  amberThreshold,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  status: number | null;
  sparkline: number[];
  greenThreshold?: number;
  amberThreshold?: number;
}) {
  const green = greenThreshold ?? 95;
  const amber = amberThreshold ?? 85;
  const tone = toneForStatus(status, green, amber);
  const TrendIcon = status === null ? Minus : status >= green ? ArrowUpRight : ArrowDownRight;
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-accent dark:bg-blue-950/40">
            <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
          </div>
          <span className={`flex items-center gap-1 text-[10px] font-medium ${tone.text}`}>
            <TrendIcon aria-hidden="true" className="h-3 w-3" />
            {tone.label}
          </span>
        </div>
        <p className="mt-4 text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <div className="mt-1 flex items-end justify-between gap-2">
          <p className="text-[22px] font-bold tracking-tight">{value}</p>
          <Sparkline color={tone.line} values={sparkline} />
        </div>
      </CardContent>
    </Card>
  );
}
