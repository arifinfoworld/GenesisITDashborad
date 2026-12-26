"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api/client";
import type { DashboardResponse } from "@/lib/dashboard/types";

type Policy = {
  id: string;
  name: string;
  priority: string;
  responseTimeMinutes: number;
  resolutionTimeMinutes: number;
  isActive: boolean;
};
type PolicyResponse = { data: Policy[] };

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d ${remainingHours}h` : `${days}d`;
}

export function SlaTracking() {
  const dashboardQuery = useQuery({
    queryKey: ["sla-tracking", "dashboard"],
    queryFn: () => apiFetch<DashboardResponse>("/api/dashboard"),
    refetchInterval: 30_000,
  });
  const policyQuery = useQuery({
    queryKey: ["sla-tracking", "policies"],
    queryFn: () => apiFetch<PolicyResponse>("/api/sla-policies?page=1&pageSize=100&sortBy=priority&sortDirection=asc"),
    refetchInterval: 60_000,
  });
  if (dashboardQuery.isLoading || policyQuery.isLoading) {
    return (
      <main className="space-y-5 p-4 md:p-8">
        <Skeleton className="h-36" />
        <Skeleton className="h-80" />
      </main>
    );
  }
  const error = dashboardQuery.error ?? policyQuery.error;
  if (error) {
    return (
      <main className="p-4 md:p-8">
        <Card>
          <CardContent className="py-10 text-center text-sm text-danger">
            {error instanceof Error ? error.message : "SLA tracking data is unavailable."}
          </CardContent>
        </Card>
      </main>
    );
  }

  const dashboard = dashboardQuery.data;
  const policies = policyQuery.data?.data ?? [];
  const rows = policies.map((policy) => {
    const dailyPriority = dashboard?.slaHeatmap.flatMap((day) =>
      day.priorities.filter((item) => item.priority === policy.priority),
    ) ?? [];
    const total = dailyPriority.reduce((sum, item) => sum + item.total, 0);
    const compliant = dailyPriority.reduce(
      (sum, item) => sum + (item.compliance === null ? 0 : (item.compliance / 100) * item.total),
      0,
    );
    const actualCompliance = total ? (compliant / total) * 100 : null;
    return { policy, total, actualCompliance };
  });
  const compliance = dashboard?.kpis.slaCompliance ?? null;

  return (
    <main className="space-y-5 p-4 md:p-8">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Overall SLA compliance · last 30 days</p>
            <p className="mt-2 text-3xl font-bold">{compliance === null ? "—" : `${compliance.toFixed(1)}%`}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Target {dashboard?.thresholds.slaCompliance.greenThreshold ?? 95}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Resolved tickets with an SLA policy</p>
            <p className="mt-2 text-3xl font-bold">{rows.reduce((sum, row) => sum + row.total, 0).toLocaleString()}</p>
            <p className="mt-1 text-[11px] text-slate-500">Evaluated by priority and weekday</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Active SLA policies</p>
            <p className="mt-2 text-3xl font-bold">{policies.filter((policy) => policy.isActive).length}</p>
            <p className="mt-1 text-[11px] text-slate-500">Policy targets are measured from ticket creation</p>
          </CardContent>
        </Card>
      </section>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Targets vs. Actuals by Priority</CardTitle>
            <CardDescription className="mt-1">Rolling 30-day resolution compliance compared with configured response and resolution targets</CardDescription>
          </div>
          <span className="text-[10px] text-slate-400">
            {dashboard?.filters.start ? `Since ${new Date(dashboard.filters.start).toLocaleDateString()}` : ""}
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto pt-2">
          {rows.length ? (
            <table className="w-full min-w-[690px] text-left text-xs">
              <thead>
                <tr className="border-b text-[10px] uppercase tracking-wide text-slate-400">
                  <th className="pb-3 font-medium">Priority</th>
                  <th className="pb-3 font-medium">Policy</th>
                  <th className="pb-3 font-medium">Response target</th>
                  <th className="pb-3 font-medium">Resolution target</th>
                  <th className="pb-3 text-right font-medium">Evaluated</th>
                  <th className="pb-3 text-right font-medium">Actual compliance</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map(({ policy, total, actualCompliance }) => {
                  const green = dashboard?.thresholds.slaCompliance.greenThreshold ?? 95;
                  const amber = dashboard?.thresholds.slaCompliance.amberThreshold ?? 85;
                  const tone = actualCompliance === null
                    ? "text-slate-500"
                    : actualCompliance >= green
                      ? "text-success"
                      : actualCompliance >= amber
                        ? "text-warning"
                        : "text-danger";
                  return (
                    <tr key={policy.id}>
                      <td className="py-3"><Badge>{policy.priority}</Badge></td>
                      <td className="py-3 font-medium">{policy.name}{!policy.isActive ? " (inactive)" : ""}</td>
                      <td className="py-3 text-slate-500">{formatDuration(policy.responseTimeMinutes)}</td>
                      <td className="py-3 text-slate-500">{formatDuration(policy.resolutionTimeMinutes)}</td>
                      <td className="py-3 text-right tabular-nums">{total}</td>
                      <td className={`py-3 text-right font-semibold tabular-nums ${tone}`}>
                        {actualCompliance === null ? "No resolved tickets" : `${actualCompliance.toFixed(1)}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">No SLA policies are configured.</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
