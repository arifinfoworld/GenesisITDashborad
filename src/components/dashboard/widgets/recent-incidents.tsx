import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { DashboardResponse } from "@/lib/dashboard/types";

export function RecentIncidents({
  data,
}: {
  data: DashboardResponse["recentIncidents"];
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent Incidents</CardTitle>
          <CardDescription className="mt-1">Latest reported service disruptions</CardDescription>
        </div>
        <span className="text-[10px] text-slate-400">{data.length} recent</span>
      </CardHeader>
      <CardContent className="overflow-x-auto pt-2">
        {data.length ? (
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b text-[10px] uppercase tracking-wide text-slate-400">
                <th className="pb-3 font-medium">Incident</th>
                <th className="pb-3 font-medium">Severity</th>
                <th className="pb-3 font-medium">Affected service</th>
                <th className="pb-3 font-medium">Related ticket</th>
                <th className="pb-3 font-medium">Started</th>
                <th className="pb-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((incident) => (
                <tr key={incident.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{incident.incidentNumber}</p>
                    <p className="mt-0.5 max-w-[220px] truncate text-slate-500">{incident.title}</p>
                  </td>
                  <td className="py-3 pr-4"><Badge>{incident.severity}</Badge></td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                    {incident.application?.name ?? incident.server?.hostname ?? "—"}
                  </td>
                  <td className="py-3 pr-4 text-slate-500">{incident.ticket?.ticketNumber ?? "—"}</td>
                  <td className="whitespace-nowrap py-3 pr-4 text-slate-500">
                    {format(new Date(incident.startedAt), "MMM d, yyyy · HH:mm")}
                  </td>
                  <td className="py-3">
                    <Badge>{incident.resolvedAt ? "RESOLVED" : "OPEN"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="py-12 text-center text-sm text-slate-500">No incidents for the selected filters.</div>
        )}
      </CardContent>
    </Card>
  );
}
