import { ClipboardList } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

const colors: Record<string, string> = {
  NEW: "bg-blue-500",
  IN_PROGRESS: "bg-violet-500",
  PENDING: "bg-amber-500",
  RESOLVED: "bg-emerald-500",
  CLOSED: "bg-slate-400",
};

const labels: Record<string, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  PENDING: "Pending",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export function ServiceRequestStatus({
  data,
}: {
  data: DashboardResponse["serviceRequestCounts"];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Service Request Status</CardTitle>
          <CardDescription className="mt-1">Requests by current workflow stage</CardDescription>
        </div>
        <div className="rounded-lg bg-blue-50 p-2 text-accent dark:bg-blue-950/40">
          <ClipboardList aria-hidden="true" className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-label={`${total} total service requests`}>
          {data.filter((item) => item.count > 0).map((item) => (
            <div
              className={colors[item.status] ?? "bg-slate-400"}
              key={item.status}
              style={{ width: `${(item.count / total) * 100}%` }}
              title={`${labels[item.status] ?? item.status}: ${item.count}`}
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {data.map((item) => (
            <div className="rounded-lg border p-3" key={item.status}>
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${colors[item.status] ?? "bg-slate-400"}`} />
                <span className="text-[11px] text-slate-500">{labels[item.status] ?? item.status}</span>
              </div>
              <p className="mt-2 text-lg font-bold tabular-nums">{item.count.toLocaleString()}</p>
            </div>
          ))}
        </div>
        {total === 0 ? <p className="text-center text-xs text-slate-500">No service requests for this period.</p> : null}
      </CardContent>
    </Card>
  );
}
