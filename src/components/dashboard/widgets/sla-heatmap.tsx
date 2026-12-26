import type { TicketPriority } from "@prisma/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

const priorities: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

function cellTone(value: number | null, greenThreshold: number, amberThreshold: number) {
  if (value === null) return "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500";
  if (value >= greenThreshold) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";
  if (value >= amberThreshold) return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
  return "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300";
}

export function SlaHeatmap({
  data,
  greenThreshold,
  amberThreshold,
}: {
  data: DashboardResponse["slaHeatmap"];
  greenThreshold: number;
  amberThreshold: number;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>SLA Compliance</CardTitle>
          <CardDescription className="mt-1">Resolved tickets meeting SLA by weekday and priority</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto pt-2">
        <table className="w-full min-w-[400px] border-separate border-spacing-1.5 text-center text-[10px]">
          <thead>
            <tr>
              <th className="w-16 pb-2 text-left font-medium text-slate-400">Day</th>
              {priorities.map((priority) => (
                <th className="pb-2 font-medium text-slate-400" key={priority}>{priority}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((day) => (
              <tr key={day.dayOfWeek}>
                <th className="pr-2 text-left font-medium text-slate-500">{day.day}</th>
                {priorities.map((priority) => {
                  const metric = day.priorities.find((item) => item.priority === priority);
                  const compliance = metric?.compliance ?? null;
                  return (
                    <td key={priority}>
                      <div
                        aria-label={`${day.day}, ${priority}: ${compliance === null ? "no resolved tickets" : `${compliance.toFixed(1)}% compliant from ${metric?.total ?? 0} tickets`}`}
                        className={`rounded-md px-2 py-3 font-semibold tabular-nums ${cellTone(compliance, greenThreshold, amberThreshold)}`}
                        title={`${metric?.total ?? 0} resolved tickets`}
                      >
                        {compliance === null ? "—" : `${Math.round(compliance)}%`}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div aria-label="SLA compliance legend" className="mt-4 flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-emerald-300" /> ≥{greenThreshold}%</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-amber-300" /> {amberThreshold}%–&lt;{greenThreshold}%</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-rose-300" /> &lt;{amberThreshold}%</span>
        </div>
      </CardContent>
    </Card>
  );
}
