import { Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

const tone = (value: number, greenThreshold: number, amberThreshold: number) =>
  value >= greenThreshold ? "bg-success" : value >= amberThreshold ? "bg-warning" : "bg-danger";

export function ServiceAvailability({
  data,
  greenThreshold,
  amberThreshold,
}: {
  data: DashboardResponse["serviceAvailability"];
  greenThreshold: number;
  amberThreshold: number;
}) {
  const services = [...data].sort((a, b) => a.healthScore - b.healthScore).slice(0, 7);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Service Availability</CardTitle>
          <CardDescription className="mt-1">Current application health score</CardDescription>
        </div>
        <div className="rounded-lg bg-blue-50 p-2 text-accent dark:bg-blue-950/40">
          <Activity aria-hidden="true" className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {services.length ? services.map((service) => (
          <div className="space-y-1.5" key={service.id}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="truncate font-medium">{service.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                <Badge>{service.status}</Badge>
                <span className="w-12 text-right font-semibold tabular-nums">
                  {service.healthScore.toFixed(1)}%
                </span>
              </span>
            </div>
            <div
              aria-label={`${service.name}: ${service.healthScore}% health`}
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={service.healthScore}
              className="h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
            >
              <div
                className={`h-full rounded-full transition-all ${tone(service.healthScore, greenThreshold, amberThreshold)}`}
                style={{ width: `${Math.min(service.healthScore, 100)}%` }}
              />
            </div>
          </div>
        )) : (
          <div className="py-12 text-center text-sm text-slate-500">No applications match these filters.</div>
        )}
      </CardContent>
    </Card>
  );
}
