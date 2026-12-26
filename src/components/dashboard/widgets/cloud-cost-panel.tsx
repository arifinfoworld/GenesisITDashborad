import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardResponse } from "@/lib/dashboard/types";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function CloudCostPanel({
  data,
}: {
  data: DashboardResponse["cloudCostByService"];
}) {
  const rows = [...data].sort((a, b) => b.actual - a.actual).slice(0, 6);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Cloud Cost Control</CardTitle>
          <CardDescription className="mt-1">Budget compared with actual spend</CardDescription>
        </div>
        <span className="text-[10px] font-medium text-slate-400">USD</span>
      </CardHeader>
      <CardContent className="overflow-x-auto pt-2">
        {rows.length ? (
          <table className="w-full min-w-[440px] text-left text-xs">
            <thead>
              <tr className="border-b text-[10px] uppercase tracking-wide text-slate-400">
                <th className="pb-3 font-medium">Service</th>
                <th className="pb-3 text-right font-medium">Budget</th>
                <th className="pb-3 text-right font-medium">Actual</th>
                <th className="pb-3 text-right font-medium">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => {
                const overBudget = row.variance > 0;
                const VarianceIcon = overBudget ? ArrowUpRight : ArrowDownRight;
                return (
                  <tr key={row.serviceId}>
                    <td className="py-3">
                      <p className="font-medium">{row.service}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{row.category}</p>
                    </td>
                    <td className="py-3 text-right tabular-nums text-slate-500">{currency.format(row.budget)}</td>
                    <td className="py-3 text-right font-medium tabular-nums">{currency.format(row.actual)}</td>
                    <td className="py-3 text-right">
                      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[10px] font-semibold ${
                        overBudget
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                      }`}>
                        <VarianceIcon aria-hidden="true" className="h-3 w-3" />
                        {row.variancePercent === null ? "—" : `${Math.abs(row.variancePercent).toFixed(1)}%`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="py-12 text-center text-sm text-slate-500">No cloud costs for this year.</div>
        )}
      </CardContent>
    </Card>
  );
}
