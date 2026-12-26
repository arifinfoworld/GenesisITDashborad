"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api/client";

type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { name: string; email: string } | null;
  before: unknown;
  after: unknown;
};
type AuditResponse = {
  data: AuditEntry[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
};

function snapshot(value: unknown) {
  if (value === null || value === undefined) return "—";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Snapshot is not available.";
  }
}

export function AuditLogWorkspace() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const params = new URLSearchParams({ page: String(page), pageSize: "25" });
  if (search.trim()) params.set("search", search.trim());
  const query = useQuery({
    queryKey: ["audit-log", page, search],
    queryFn: () => apiFetch<AuditResponse>(`/api/audit-logs?${params}`),
    refetchInterval: 30_000,
  });
  const entries = query.data?.data ?? [];
  const pagination = query.data?.pagination;

  return (
    <main className="p-4 md:p-8">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Audit Log</CardTitle>
            <CardDescription className="mt-1">
              {pagination ? `${pagination.total.toLocaleString()} recorded changes` : "Review recorded changes"}
            </CardDescription>
          </div>
          <input
            aria-label="Search audit log"
            className="h-9 w-full max-w-xs rounded-lg border bg-background px-3 text-xs"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search action or record ID..."
            type="search"
            value={search}
          />
        </CardHeader>
        <CardContent>
          {query.isLoading ? (
            <div className="space-y-2" aria-label="Loading audit log">
              {Array.from({ length: 6 }, (_, index) => <Skeleton className="h-16" key={index} />)}
            </div>
          ) : query.error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
              <p>{query.error instanceof Error ? query.error.message : "The audit log could not be loaded."}</p>
              <p className="mt-1 text-xs">Audit log access requires the audit:read permission.</p>
            </div>
          ) : entries.length ? (
            <div className="space-y-3">
              {entries.map((entry) => (
                <details className="rounded-lg border p-4" key={entry.id}>
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">{entry.action.replaceAll("_", " ")}</span>
                    <span className="text-slate-500">{entry.entityType} · {entry.entityId}</span>
                    <span className="text-slate-500">{entry.actor?.name ?? "System"} · {new Date(entry.createdAt).toLocaleString()}</span>
                  </summary>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Before</p>
                      <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-[10px]">{snapshot(entry.before)}</pre>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">After</p>
                      <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-[10px]">{snapshot(entry.after)}</pre>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed py-14 text-center text-sm text-slate-500">
              No audit events match the current search.
            </div>
          )}
          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>{pagination ? `Page ${pagination.page} of ${Math.max(pagination.pageCount, 1)}` : ""}</span>
            <div className="flex gap-2">
              <Button disabled={page <= 1 || query.isFetching} onClick={() => setPage((value) => value - 1)} size="sm" variant="outline">Previous</Button>
              <Button disabled={!pagination || page >= pagination.pageCount || query.isFetching} onClick={() => setPage((value) => value + 1)} size="sm" variant="outline">Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
