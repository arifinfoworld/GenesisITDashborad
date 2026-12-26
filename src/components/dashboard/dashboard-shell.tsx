"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Clock3, Cloud, Server, Ticket, Boxes } from "lucide-react";
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { Sidebar } from "@/components/dashboard/sidebar";
import { ApplicationPortfolio } from "@/components/dashboard/widgets/application-portfolio";
import { CloudCostPanel } from "@/components/dashboard/widgets/cloud-cost-panel";
import { IncidentAnalysis } from "@/components/dashboard/widgets/incident-analysis";
import { InfrastructurePanel } from "@/components/dashboard/widgets/infrastructure-panel";
import { KpiCard } from "@/components/dashboard/widgets/kpi-card";
import { RecentIncidents } from "@/components/dashboard/widgets/recent-incidents";
import { ServiceAvailability } from "@/components/dashboard/widgets/service-availability";
import { ServiceDeskChart } from "@/components/dashboard/widgets/service-desk-chart";
import { ServiceRequestStatus } from "@/components/dashboard/widgets/service-request-status";
import { SlaHeatmap } from "@/components/dashboard/widgets/sla-heatmap";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api/client";
import type { DashboardResponse } from "@/lib/dashboard/types";
import { useDashboardFilters } from "@/lib/stores/dashboard-filters";

function formatPercent(value: number | null) {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function formatHours(value: number | null) {
  return value === null ? "—" : `${value.toFixed(1)}h`;
}

function DashboardLoading() {
  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => <Skeleton className="h-36" key={index} />)}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => <Skeleton className="h-72" key={index} />)}
      </div>
    </div>
  );
}

export function DashboardShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const filters = useDashboardFilters(useShallow((state) => ({
    year: state.year,
    month: state.month,
    departmentId: state.departmentId,
    priority: state.priority,
  })));
  const params = new URLSearchParams({ year: String(filters.year) });
  if (filters.month) params.set("month", String(filters.month));
  if (filters.departmentId) params.set("departmentId", filters.departmentId);
  if (filters.priority) params.set("priority", filters.priority);

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", filters],
    queryFn: () => apiFetch<DashboardResponse>(`/api/dashboard?${params.toString()}`),
    refetchInterval: 30_000,
  });

  return (
    <div className="min-h-screen">
      <Sidebar isOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="min-w-0 lg:pl-[250px]">
        <DashboardHeader onMenuClick={() => setMobileNavOpen(true)} />
        {dashboardQuery.isLoading ? (
          <DashboardLoading />
        ) : dashboardQuery.error ? (
          <main className="p-5 md:p-8">
            <Card className="mx-auto max-w-xl">
              <CardContent className="flex flex-col items-center py-12 text-center">
                <AlertCircle className="h-10 w-10 text-danger" />
                <h2 className="mt-4 text-lg font-semibold">Dashboard data is unavailable</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {dashboardQuery.error instanceof Error
                    ? dashboardQuery.error.message
                    : "Please check your connection and try again."}
                </p>
                <Button className="mt-5" onClick={() => dashboardQuery.refetch()}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          </main>
        ) : dashboardQuery.data ? (
          <main className="space-y-5 p-4 md:space-y-6 md:p-8">
            <section aria-label="Key performance indicators" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              <KpiCard
                icon={Server}
                label="System Availability"
                sparkline={dashboardQuery.data.serviceAvailability.map((service) => service.healthScore)}
                status={dashboardQuery.data.kpis.systemAvailability}
                greenThreshold={dashboardQuery.data.thresholds.availability.greenThreshold}
                amberThreshold={dashboardQuery.data.thresholds.availability.amberThreshold}
                value={formatPercent(dashboardQuery.data.kpis.systemAvailability)}
              />
              <KpiCard
                icon={Ticket}
                label="Open Tickets"
                sparkline={dashboardQuery.data.statusCounts.map((status) => status.count)}
                status={null}
                value={dashboardQuery.data.kpis.totalOpenTickets.toLocaleString()}
              />
              <KpiCard
                icon={ArrowUpRight}
                label="SLA Compliance"
                sparkline={dashboardQuery.data.slaHeatmap.flatMap((day) =>
                  day.priorities.flatMap((priority) => priority.compliance ?? []),
                )}
                status={dashboardQuery.data.kpis.slaCompliance}
                greenThreshold={dashboardQuery.data.thresholds.slaCompliance.greenThreshold}
                amberThreshold={dashboardQuery.data.thresholds.slaCompliance.amberThreshold}
                value={formatPercent(dashboardQuery.data.kpis.slaCompliance)}
              />
              <KpiCard
                icon={Cloud}
                label="Cloud Utilization"
                sparkline={dashboardQuery.data.infrastructure.metrics.flatMap((metric) =>
                  metric.value === null ? [] : [metric.value],
                )}
                status={dashboardQuery.data.kpis.cloudUtilization}
                greenThreshold={dashboardQuery.data.thresholds.cloudUtilization.greenThreshold}
                amberThreshold={dashboardQuery.data.thresholds.cloudUtilization.amberThreshold}
                value={formatPercent(dashboardQuery.data.kpis.cloudUtilization)}
              />
              <KpiCard
                icon={Boxes}
                label="Asset Health"
                sparkline={dashboardQuery.data.assetStatusCounts.map((item) => item.count)}
                status={dashboardQuery.data.kpis.assetHealth}
                greenThreshold={dashboardQuery.data.thresholds.assetHealth.greenThreshold}
                amberThreshold={dashboardQuery.data.thresholds.assetHealth.amberThreshold}
                value={formatPercent(dashboardQuery.data.kpis.assetHealth)}
              />
              <KpiCard
                icon={Clock3}
                label="Avg. Resolution Time"
                sparkline={dashboardQuery.data.serviceDeskPerformance.map((item) => item.resolved)}
                status={null}
                value={formatHours(dashboardQuery.data.kpis.averageResolutionHours)}
              />
            </section>

            <section className="grid gap-5 xl:grid-cols-2">
              <ServiceAvailability
                amberThreshold={dashboardQuery.data.thresholds.availability.amberThreshold}
                data={dashboardQuery.data.serviceAvailability}
                greenThreshold={dashboardQuery.data.thresholds.availability.greenThreshold}
              />
              <ServiceDeskChart data={dashboardQuery.data.serviceDeskPerformance} />
            </section>
            <section className="grid gap-5 xl:grid-cols-2">
              <InfrastructurePanel data={dashboardQuery.data.infrastructure.metrics} />
              <ApplicationPortfolio data={dashboardQuery.data.applicationPortfolio} />
            </section>
            <section className="grid gap-5 xl:grid-cols-2">
              <CloudCostPanel data={dashboardQuery.data.cloudCostByService} />
              <ServiceRequestStatus data={dashboardQuery.data.serviceRequestCounts} />
            </section>
            <section className="grid gap-5 xl:grid-cols-2">
              <SlaHeatmap
                amberThreshold={dashboardQuery.data.thresholds.slaCompliance.amberThreshold}
                data={dashboardQuery.data.slaHeatmap}
                greenThreshold={dashboardQuery.data.thresholds.slaCompliance.greenThreshold}
              />
              <IncidentAnalysis data={dashboardQuery.data.incidentAnalysis} />
            </section>
            <RecentIncidents data={dashboardQuery.data.recentIncidents} />
            <p className="pb-2 text-center text-[11px] text-slate-400">
              Data refreshes automatically every 30 seconds · filtered to the selected period
            </p>
          </main>
        ) : (
          <main className="p-8">
            <Card>
              <CardHeader>
                <CardTitle>No dashboard data</CardTitle>
                <CardDescription>There is no data for the current filter selection.</CardDescription>
              </CardHeader>
            </Card>
          </main>
        )}
      </div>
    </div>
  );
}
