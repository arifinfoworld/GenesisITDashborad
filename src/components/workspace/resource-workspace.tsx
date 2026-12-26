"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useMemo, useState, useEffect, type ChangeEvent, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api/client";
import type { ResourceConfig, ResourceField } from "@/lib/workspace/resource-config";
import { formatSlaCountdown } from "@/lib/workspace/ticket-time";

type DataRecord = Record<string, unknown> & { id: string };
type ListResult = { data: DataRecord[]; total: number; page: number; pageSize: number };
type ApiListPayload = {
  data?: unknown;
  total?: unknown;
  pagination?: { total?: unknown };
};
type OptionRecord = { id: string; name: string };
type ImportCandidate = { rowNumber: number; payload: Record<string, unknown>; errors: string[] };
type TicketDetailRecord = {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  type: string;
  status: string;
  priority: string;
  createdAt: string;
  dueAt: string | null;
  requester: { name: string; email: string };
  assignee: { name: string; email: string } | null;
  department: { name: string } | null;
  comments: {
    id: string;
    body: string;
    isInternal: boolean;
    createdAt: string;
    author: { name: string };
  }[];
};
const ticketStatuses = ["NEW", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseListPayload(payload: unknown, page: number, pageSize: number): ListResult {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error("The server returned an invalid list response.");
  }
  const data = payload.data;
  if (!data.every((item) => isRecord(item) && typeof item.id === "string")) {
    throw new Error("The server returned an invalid record.");
  }
  const response = payload as ApiListPayload;
  const total = typeof response.total === "number"
    ? response.total
    : isRecord(response.pagination) && typeof response.pagination.total === "number"
      ? response.pagination.total
      : data.length;
  return { data: data as DataRecord[], total, page, pageSize };
}

function recordValue(record: DataRecord, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (!isRecord(value)) return undefined;
    return value[key];
  }, record);
}

function displayValue(value: unknown, key: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return key.toLowerCase().includes("percent") || key.toLowerCase().includes("score")
      ? `${value.toFixed(1)}%`
      : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
  if (Array.isArray(value)) return value.join(", ") || "—";
  if (typeof value === "string") {
    if (/At$|Expiry$/.test(key) && !Number.isNaN(Date.parse(value))) {
      return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
    }
    return value.replaceAll("_", " ");
  }
  return "—";
}

function inputValue(value: unknown, field: ResourceField): string | boolean {
  if (field.type === "checkbox") return value === true;
  if (field.type === "date" && typeof value === "string") return value.slice(0, 16);
  if (field.type === "list" && Array.isArray(value)) return value.join(", ");
  return value === null || value === undefined ? "" : String(value);
}

function optionRecords(payload: unknown): OptionRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) return [];
  return payload.data.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== "string") return [];
    const label = typeof item.name === "string"
      ? item.name
      : typeof item.email === "string"
        ? item.email
        : item.id;
    return [{ id: item.id, name: label }];
  });
}

function safeCsvCell(value: string) {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error("The CSV file contains an unterminated quoted value.");
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function excelCellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(excelCellText).join("");
  }
  if (isRecord(value)) {
    if (typeof value.text === "string") return value.text;
    if (typeof value.result === "string" || typeof value.result === "number") return String(value.result);
    if (Array.isArray(value.richText)) {
      return value.richText.flatMap((part) =>
        isRecord(part) && typeof part.text === "string" ? [part.text] : [],
      ).join("");
    }
  }
  return "";
}

function normalizeImportValue(raw: string, field: ResourceField): { value?: unknown; error?: string } {
  const value = raw.trim();
  if (!value) {
    if (field.required) return { error: `${field.label} is required.` };
    return field.nullable ? { value: null } : {};
  }
  if (field.type === "number") {
    const number = Number(value);
    return Number.isFinite(number) ? { value: number } : { error: `${field.label} must be a number.` };
  }
  if (field.type === "date") {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? { error: `${field.label} must be a date or ISO timestamp.` }
      : { value: date.toISOString() };
  }
  if (field.type === "checkbox") {
    const normalized = value.toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return { value: true };
    if (["false", "0", "no", "off"].includes(normalized)) return { value: false };
    return { error: `${field.label} must be true or false.` };
  }
  if (field.type === "list") {
    return { value: value.split(",").map((item) => item.trim()).filter(Boolean) };
  }
  if (field.type === "select" && field.options) {
    const normalized = value.toUpperCase().replace(/[\s-]+/g, "_");
    const option = field.options.find((item) => item === normalized);
    return option ? { value: option } : { error: `${field.label} must match one of the configured options.` };
  }
  return { value };
}

export function ResourceWorkspace({ config }: { config: ResourceConfig }) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState(config.defaultSort);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [formRecord, setFormRecord] = useState<DataRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [exportFormat, setExportFormat] = useState<"csv" | "xlsx" | "pdf">("csv");
  const [importCandidates, setImportCandidates] = useState<ImportCandidate[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importFailures, setImportFailures] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [detailTicketId, setDetailTicketId] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [commentIsInternal, setCommentIsInternal] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [clockNow, setClockNow] = useState(0);
  const pageSize = 25;

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    sortBy,
    sortDirection,
  });
  if (search.trim()) params.set("search", search.trim());
  for (const [key, value] of Object.entries(filterValues)) {
    if (value) params.set(key, value);
  }
  const listUrl = `/api/${config.endpoint}?${params.toString()}`;
  const query = useQuery({
    queryKey: ["resource", config.endpoint, page, search, sortBy, sortDirection, filterValues],
    queryFn: async () => parseListPayload(await apiFetch<unknown>(listUrl), page, pageSize),
    refetchInterval: 30_000,
  });
  const ticketDetailQuery = useQuery({
    queryKey: ["ticket-detail", detailTicketId],
    queryFn: () => apiFetch<{ data: TicketDetailRecord }>(`/api/tickets/${detailTicketId}`),
    enabled: config.endpoint === "tickets" && detailTicketId !== null,
  });
  const canManageTickets = session?.user.permissions.includes("*") === true ||
    session?.user.permissions.includes("tickets:manage") === true;
  useEffect(() => {
    if (!detailTicketId) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [detailTicketId]);

  const needsOptionSource = (source: NonNullable<ResourceField["optionSource"]>) =>
    config.fields.some((field) => field.optionSource === source);
  const departmentsQuery = useQuery({
    queryKey: ["resource-options", "departments"],
    queryFn: () => apiFetch<unknown>("/api/departments?page=1&pageSize=100"),
    enabled: needsOptionSource("departments"),
    staleTime: 5 * 60_000,
  });
  const rolesQuery = useQuery({
    queryKey: ["resource-options", "roles"],
    queryFn: () => apiFetch<unknown>("/api/roles?page=1&pageSize=100"),
    enabled: needsOptionSource("roles"),
    staleTime: 5 * 60_000,
  });
  const usersQuery = useQuery({
    queryKey: ["resource-options", "users"],
    queryFn: () => apiFetch<unknown>("/api/users?page=1&pageSize=100"),
    enabled: needsOptionSource("users"),
    staleTime: 5 * 60_000,
  });
  const cloudServicesQuery = useQuery({
    queryKey: ["resource-options", "cloud-services"],
    queryFn: () => apiFetch<unknown>("/api/cloud-services?page=1&pageSize=100"),
    enabled: needsOptionSource("cloud-services"),
    staleTime: 5 * 60_000,
  });
  const optionSets = useMemo(() => ({
    departments: optionRecords(departmentsQuery.data),
    roles: optionRecords(rolesQuery.data),
    users: optionRecords(usersQuery.data),
    "cloud-services": optionRecords(cloudServicesQuery.data),
  }), [departmentsQuery.data, rolesQuery.data, usersQuery.data, cloudServicesQuery.data]);

  const records = query.data?.data ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / pageSize));
  const visibleFields = config.fields.filter((field) =>
    formRecord ? field.edit !== false : field.create !== false,
  );

  function openCreateForm() {
    setFormRecord(null);
    setFormOpen(true);
  }

  function openEditForm(record: DataRecord) {
    setFormRecord(record);
    setFormOpen(true);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};

    for (const field of visibleFields) {
      if (field.type === "checkbox") {
        payload[field.name] = formData.get(field.name) === "on";
        continue;
      }
      const raw = String(formData.get(field.name) ?? "").trim();
      if (!raw) {
        if (field.nullable) payload[field.name] = null;
        continue;
      }
      if (field.type === "number") {
        const number = Number(raw);
        if (!Number.isFinite(number)) {
          toast.error(`${field.label} must be a valid number.`);
          setIsSaving(false);
          return;
        }
        payload[field.name] = number;
      } else if (field.type === "date") {
        const date = new Date(raw);
        if (Number.isNaN(date.getTime())) {
          toast.error(`${field.label} must be a valid date.`);
          setIsSaving(false);
          return;
        }
        payload[field.name] = date.toISOString();
      } else if (field.type === "list") {
        payload[field.name] = raw.split(",").map((item) => item.trim()).filter(Boolean);
      } else {
        payload[field.name] = raw;
      }
    }

    try {
      const url = formRecord
        ? `/api/${config.endpoint}/${formRecord.id}`
        : `/api/${config.endpoint}`;
      await apiFetch(url, {
        method: formRecord ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      await queryClient.invalidateQueries({ queryKey: ["resource", config.endpoint] });
      toast.success(`${config.singular} ${formRecord ? "updated" : "created"}.`);
      setFormOpen(false);
      setFormRecord(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not save ${config.singular}.`);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteRecord(record: DataRecord) {
    if (!window.confirm(`Delete this ${config.singular}? This action cannot be undone.`)) return;
    try {
      await apiFetch(`/api/${config.endpoint}/${record.id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["resource", config.endpoint] });
      toast.success(`${config.singular} deleted.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not delete ${config.singular}.`);
    }
  }

  async function applyBulkStatus() {
    if (!selectedIds.length || !bulkStatus) return;
    try {
      await apiFetch("/api/tickets/bulk", {
        method: "PATCH",
        body: JSON.stringify({ ids: selectedIds, status: bulkStatus }),
      });
      await queryClient.invalidateQueries({ queryKey: ["resource", config.endpoint] });
      toast.success(`Updated ${selectedIds.length} tickets.`);
      setSelectedIds([]);
      setBulkStatus("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update selected tickets.");
    }
  }

  async function postTicketComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detailTicketId || !commentBody.trim()) return;
    setIsPostingComment(true);
    try {
      await apiFetch(`/api/tickets/${detailTicketId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: commentBody.trim(), isInternal: commentIsInternal }),
      });
      await queryClient.invalidateQueries({ queryKey: ["ticket-detail", detailTicketId] });
      setCommentBody("");
      setCommentIsInternal(false);
      toast.success("Comment added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add comment.");
    } finally {
      setIsPostingComment(false);
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImportCandidates([]);
    setImportFailures([]);
    setImportFileName("");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Import files must be 5 MB or smaller.");
      return;
    }

    try {
      let rows: string[][];
      if (file.name.toLowerCase().endsWith(".csv")) {
        rows = parseCsv(await file.text());
      } else if (file.name.toLowerCase().endsWith(".xlsx")) {
        const { default: ExcelJS } = await import("exceljs");
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(await file.arrayBuffer());
        const worksheet = workbook.worksheets[0];
        if (!worksheet) throw new Error("The Excel workbook does not contain a worksheet.");
        rows = [];
        worksheet.eachRow({ includeEmpty: false }, (row) => {
          const values: string[] = [];
          row.eachCell({ includeEmpty: true }, (cell) => values.push(excelCellText(cell.value)));
          rows.push(values);
        });
      } else {
        throw new Error("Choose a CSV or XLSX file.");
      }
      if (rows.length < 2) throw new Error("The import file must include a header row and at least one data row.");
      const sourceFields = config.fields.filter((field) => field.create !== false);
      const headerKeys = rows[0].map((header) => {
        const normalized = header.trim().toLowerCase();
        return sourceFields.find((field) =>
          field.name.toLowerCase() === normalized || field.label.toLowerCase() === normalized,
        )?.name ?? null;
      });
      if (!headerKeys.some(Boolean)) {
        throw new Error(`Use column headers matching field names or labels, such as "${sourceFields[0]?.name ?? "name"}".`);
      }
      const dataRows = rows.slice(1).filter((row) => row.some((value) => value.trim()));
      if (dataRows.length > 100) throw new Error("Imports are limited to 100 records per file.");

      const candidates = dataRows.map((row, index) => {
        const payload: Record<string, unknown> = {};
        const errors: string[] = [];
        for (const [columnIndex, fieldName] of headerKeys.entries()) {
          if (!fieldName) continue;
          const field = sourceFields.find((item) => item.name === fieldName);
          if (!field) continue;
          const result = normalizeImportValue(row[columnIndex] ?? "", field);
          if (result.error) errors.push(result.error);
          else if (result.value !== undefined) payload[field.name] = result.value;
        }
        for (const field of sourceFields) {
          if (field.required && !headerKeys.includes(field.name)) {
            errors.push(`Missing required column "${field.name}".`);
          }
        }
        return { rowNumber: index + 2, payload, errors };
      });
      if (!candidates.length) throw new Error("The import file contains no data rows.");
      setImportCandidates(candidates);
      setImportFileName(file.name);
      toast.success(`Validated ${candidates.length} import rows.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The import file could not be read.");
    }
  }

  async function importValidRows() {
    const validRows = importCandidates.filter((candidate) => candidate.errors.length === 0);
    if (!validRows.length) return;
    setIsImporting(true);
    const failures: string[] = [];
    let imported = 0;
    for (const candidate of validRows) {
      try {
        await apiFetch(`/api/${config.endpoint}`, {
          method: "POST",
          body: JSON.stringify(candidate.payload),
        });
        imported += 1;
      } catch (error) {
        failures.push(`Row ${candidate.rowNumber}: ${error instanceof Error ? error.message : "Import failed."}`);
      }
    }
    if (imported) {
      await queryClient.invalidateQueries({ queryKey: ["resource", config.endpoint] });
      toast.success(`Imported ${imported} ${config.singular}${imported === 1 ? "" : "s"}.`);
    }
    if (failures.length) toast.error(`${failures.length} row(s) could not be imported. See details below.`);
    setImportFailures(failures);
    setImportCandidates([]);
    setImportFileName("");
    setIsImporting(false);
  }

  function downloadImportTemplate() {
    const fields = config.fields.filter((field) => field.create !== false);
    const csv = `\uFEFF${fields.map((field) => safeCsvCell(field.name)).join(",")}\r\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${config.endpoint}-import-template.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportCurrentPage() {
    if (!records.length) {
      toast.error("There are no rows on this page to export.");
      return;
    }
    try {
      const rows = records.map((record) =>
        config.columns.map((column) => displayValue(recordValue(record, column.key), column.key)),
      );
      let file: Blob;
      let extension: string;
      if (exportFormat === "csv") {
        const csvRows = [
          config.columns.map((column) => safeCsvCell(column.label)).join(","),
          ...rows.map((row) => row.map(safeCsvCell).join(",")),
        ];
        file = new Blob([`\uFEFF${csvRows.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
        extension = "csv";
      } else if (exportFormat === "xlsx") {
        const { default: ExcelJS } = await import("exceljs");
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet(config.title.slice(0, 31));
        worksheet.columns = config.columns.map((column) => ({
          header: column.label,
          key: column.key,
          width: Math.min(Math.max(column.label.length + 4, 14), 36),
        }));
        rows.forEach((row) => worksheet.addRow(row));
        worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
        worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1F3A" } };
        worksheet.views = [{ state: "frozen", ySplit: 1 }];
        const buffer = await workbook.xlsx.writeBuffer();
        file = new Blob([new Uint8Array(buffer)], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        extension = "xlsx";
      } else {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
        const left = 36;
        const maxWidth = pdf.internal.pageSize.getWidth() - left * 2;
        let y = 42;
        pdf.setFontSize(15);
        pdf.text(config.title, left, y);
        y += 24;
        pdf.setFontSize(8);
        pdf.text(config.columns.map((column) => column.label).join("  |  "), left, y);
        y += 18;
        for (const row of rows) {
          const text = config.columns.map((column, index) => `${column.label}: ${row[index]}`).join("  ·  ");
          const wrapped = pdf.splitTextToSize(text, maxWidth);
          const lines = Array.isArray(wrapped) ? wrapped : [wrapped];
          if (y + lines.length * 11 > pdf.internal.pageSize.getHeight() - 36) {
            pdf.addPage();
            y = 36;
          }
          pdf.text(lines, left, y);
          y += lines.length * 11 + 8;
        }
        file = pdf.output("blob");
        extension = "pdf";
      }

      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${config.endpoint}-page-${page}.${extension}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Exported ${records.length} ${config.singular}${records.length === 1 ? "" : "s"} as ${extension.toUpperCase()}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The export could not be generated.");
    }
  }

  return (
    <main className="space-y-5 p-4 md:p-8">
      <Card>
        <CardHeader className="flex-wrap items-center">
          <div>
            <CardTitle>{config.title}</CardTitle>
            <CardDescription className="mt-1">
              {query.data ? `${query.data.total.toLocaleString()} records` : "Search and manage records"}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border px-3 text-xs font-medium hover:bg-muted">
              Import CSV/XLSX
              <input
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(event) => void handleImportFile(event)}
                type="file"
                title="Use a CSV/XLSX header row with field names or labels. Up to 100 rows and 5 MB."
              />
            </label>
            <Button onClick={downloadImportTemplate} size="sm" variant="outline">CSV template</Button>
            <label className="sr-only" htmlFor={`export-format-${config.endpoint}`}>Export format</label>
            <select
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              id={`export-format-${config.endpoint}`}
              onChange={(event) => {
                const format = event.target.value;
                if (format === "csv" || format === "xlsx" || format === "pdf") {
                  setExportFormat(format);
                }
              }}
              value={exportFormat}
            >
              <option value="csv">CSV</option>
              <option value="xlsx">Excel</option>
              <option value="pdf">PDF</option>
            </select>
            <Button onClick={() => void exportCurrentPage()} size="sm" variant="outline">
              <Download aria-hidden="true" className="h-4 w-4" /> Export page
            </Button>
            <Button onClick={openCreateForm} size="sm">
              <Plus aria-hidden="true" className="h-4 w-4" /> Add {config.singular}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {importCandidates.length ? (
            <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">{importFileName}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {importCandidates.filter((row) => !row.errors.length).length} ready · {importCandidates.filter((row) => row.errors.length).length} with validation errors · maximum 100 rows
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    disabled={isImporting || !importCandidates.some((row) => !row.errors.length)}
                    onClick={() => void importValidRows()}
                    size="sm"
                  >
                    {isImporting ? "Importing..." : "Import valid rows"}
                  </Button>
                  <Button onClick={() => setImportCandidates([])} size="sm" variant="outline">Cancel</Button>
                </div>
              </div>
              {importCandidates.some((row) => row.errors.length) ? (
                <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-danger" aria-label="Import validation errors">
                  {importCandidates.filter((row) => row.errors.length).slice(0, 10).map((row) => (
                    <li key={row.rowNumber}>Row {row.rowNumber}: {row.errors.join(" ")}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {importFailures.length ? (
            <ul className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300" aria-label="Import failures">
              {importFailures.map((failure) => <li key={failure}>{failure}</li>)}
            </ul>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                aria-label={`Search ${config.title.toLowerCase()}`}
                className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-xs"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder={`Search ${config.title.toLowerCase()}...`}
                type="search"
                value={search}
              />
            </div>
            {config.filters?.map((filter) => (
              <select
                aria-label={filter.label}
                className="h-9 rounded-lg border bg-background px-2.5 text-xs"
                key={filter.key}
                onChange={(event) => {
                  setFilterValues((current) => ({ ...current, [filter.key]: event.target.value }));
                  setPage(1);
                }}
                value={filterValues[filter.key] ?? ""}
              >
                <option value="">{filter.label}</option>
                {filter.options.map((option) => (
                  <option key={option} value={option}>
                    {option === "true" ? "Enabled" : option === "false" ? "Disabled" : option.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            ))}
            <label className="flex h-9 items-center gap-2 rounded-lg border bg-background px-2.5 text-xs">
              Sort
              <select
                aria-label="Sort records by"
                className="bg-transparent font-medium outline-none"
                onChange={(event) => {
                  setSortBy(event.target.value);
                  setPage(1);
                }}
                value={sortBy}
              >
                {config.sortFields.map((field) => <option key={field.value} value={field.value}>{field.label}</option>)}
              </select>
            </label>
            <Button
              aria-label={`Sort ${sortDirection === "desc" ? "ascending" : "descending"}`}
              onClick={() => setSortDirection((direction) => direction === "desc" ? "asc" : "desc")}
              size="sm"
              variant="outline"
            >
              {sortDirection === "desc" ? "Newest first" : "Oldest first"}
            </Button>
          </div>

          {config.ticketBulkActions && selectedIds.length ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-blue-50 p-3 dark:bg-blue-950/30">
              <span className="text-xs font-medium">{selectedIds.length} selected</span>
              <select
                aria-label="Set selected ticket status"
                className="h-8 rounded-md border bg-background px-2 text-xs"
                onChange={(event) => setBulkStatus(event.target.value)}
                value={bulkStatus}
              >
                <option value="">Set status...</option>
                {ticketStatuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
              </select>
              <Button disabled={!bulkStatus} onClick={applyBulkStatus} size="sm">Apply</Button>
              <Button onClick={() => setSelectedIds([])} size="sm" variant="ghost">Clear</Button>
            </div>
          ) : null}

          {query.isLoading ? (
            <div className="space-y-2" aria-label="Loading records">
              {Array.from({ length: 6 }, (_, index) => <Skeleton className="h-11" key={index} />)}
            </div>
          ) : query.error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
              <p className="font-semibold">Could not load {config.title.toLowerCase()}.</p>
              <p className="mt-1">{query.error instanceof Error ? query.error.message : "Please try again."}</p>
              <Button className="mt-3" onClick={() => query.refetch()} size="sm" variant="outline">Retry</Button>
            </div>
          ) : records.length ? (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-muted/60">
                  <tr>
                    {config.ticketBulkActions ? (
                      <th className="w-10 px-3 py-3">
                        <input
                          aria-label="Select all tickets on this page"
                          checked={records.every((record) => selectedIds.includes(record.id))}
                          onChange={(event) => setSelectedIds((ids) => event.target.checked
                            ? Array.from(new Set([...ids, ...records.map((record) => record.id)]))
                            : ids.filter((id) => !records.some((record) => record.id === id)))}
                          type="checkbox"
                        />
                      </th>
                    ) : null}
                    {config.columns.map((column) => (
                      <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-500" key={column.key}>{column.label}</th>
                    ))}
                    <th className="px-4 py-3 text-right font-semibold text-slate-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {records.map((record) => (
                    <tr className="hover:bg-muted/30" key={record.id}>
                      {config.ticketBulkActions ? (
                        <td className="px-3 py-3">
                          <input
                            aria-label={`Select ${String(record.ticketNumber ?? "ticket")}`}
                            checked={selectedIds.includes(record.id)}
                            onChange={(event) => setSelectedIds((ids) => event.target.checked
                              ? [...ids, record.id]
                              : ids.filter((id) => id !== record.id))}
                            type="checkbox"
                          />
                        </td>
                      ) : null}
                      {config.columns.map((column) => {
                        const value = recordValue(record, column.key);
                        return (
                          <td className="max-w-[260px] px-4 py-3" key={column.key}>
                            {column.key === "status" || column.key === "priority" || column.key === "severity" || column.key === "format"
                              ? <Badge>{displayValue(value, column.key)}</Badge>
                              : <span className="block truncate">{displayValue(value, column.key)}</span>}
                          </td>
                        );
                      })}
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Button aria-label={`Edit ${config.singular}`} onClick={() => openEditForm(record)} size="icon" variant="ghost">
                          <Pencil aria-hidden="true" className="h-4 w-4" />
                        </Button>
                        {config.ticketBulkActions ? (
                          <Button
                            aria-label={`View ${String(record.ticketNumber ?? "ticket")}`}
                            onClick={() => {
                              setClockNow(Date.now());
                              setDetailTicketId(record.id);
                            }}
                            size="icon"
                            variant="ghost"
                          >
                            <Eye aria-hidden="true" className="h-4 w-4" />
                          </Button>
                        ) : null}
                        <Button aria-label={`Delete ${config.singular}`} onClick={() => deleteRecord(record)} size="icon" variant="ghost">
                          <Trash2 aria-hidden="true" className="h-4 w-4 text-danger" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed py-14 text-center">
              <p className="text-sm font-semibold">No {config.title.toLowerCase()} found</p>
              <p className="mt-1 text-xs text-slate-500">Try another search or create a new {config.singular}.</p>
              <Button className="mt-4" onClick={openCreateForm} size="sm" variant="outline">
                <Plus aria-hidden="true" className="h-4 w-4" /> Add {config.singular}
              </Button>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              {query.data ? `Page ${query.data.page} of ${pageCount} · ${query.data.total.toLocaleString()} total` : ""}
            </span>
            <div className="flex gap-2">
              <Button disabled={page <= 1 || query.isFetching} onClick={() => setPage((current) => current - 1)} size="sm" variant="outline">Previous</Button>
              <Button disabled={page >= pageCount || query.isFetching} onClick={() => setPage((current) => current + 1)} size="sm" variant="outline">Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <section aria-labelledby="resource-form-title" aria-modal="true" className="my-auto w-full max-w-2xl rounded-xl border bg-card shadow-2xl" role="dialog">
            <div className="flex items-start justify-between border-b p-5">
              <div>
                <h2 className="text-base font-semibold" id="resource-form-title">
                  {formRecord ? `Edit ${config.singular}` : `Add ${config.singular}`}
                </h2>
                <p className="mt-1 text-xs text-slate-500">Changes are validated and recorded in the audit log.</p>
              </div>
              <Button aria-label="Close form" onClick={() => setFormOpen(false)} size="icon" variant="ghost">
                <X aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
            <form className="max-h-[75vh] space-y-4 overflow-y-auto p-5" onSubmit={submitForm}>
              <div className="grid gap-4 sm:grid-cols-2">
                {visibleFields.map((field) => {
                  const currentValue = formRecord
                    ? inputValue(recordValue(formRecord, field.name), field)
                    : field.defaultValue ?? "";
                  const options = field.optionSource
                    ? optionSets[field.optionSource]
                    : (field.options ?? []).map((value) => ({ id: value, name: value.replaceAll("_", " ") }));
                  const loadingOptions = field.optionSource === "departments" ? departmentsQuery.isLoading
                    : field.optionSource === "roles" ? rolesQuery.isLoading
                      : field.optionSource === "users" ? usersQuery.isLoading
                        : field.optionSource === "cloud-services" ? cloudServicesQuery.isLoading
                          : false;
                  return (
                    <label className={`block text-xs font-medium ${field.type === "textarea" ? "sm:col-span-2" : ""}`} key={field.name}>
                      {field.label}
                      {field.type === "textarea" || field.type === "list" ? (
                        <textarea
                          className="mt-1.5 min-h-24 w-full rounded-lg border bg-background px-3 py-2 text-sm"
                          defaultValue={String(currentValue)}
                          name={field.name}
                          required={field.required}
                          rows={field.type === "list" ? 3 : 4}
                        />
                      ) : field.type === "select" ? (
                        <select
                          className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3 text-sm"
                          defaultValue={String(currentValue)}
                          name={field.name}
                          required={field.required}
                        >
                          <option value="">{loadingOptions ? "Loading options..." : "Select..."}</option>
                          {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                        </select>
                      ) : field.type === "checkbox" ? (
                        <span className="mt-1.5 flex h-10 items-center gap-2 rounded-lg border px-3">
                          <input                           defaultChecked={currentValue === true || (!formRecord && field.defaultValue === true)} name={field.name} type="checkbox" />
                          <span className="font-normal text-slate-500">Enabled</span>
                        </span>
                      ) : (
                        <input
                          className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3 text-sm"
                          defaultValue={String(currentValue)}
                          max={field.type === "number" && field.name === "month" ? 12 : undefined}
                          min={field.type === "number" && field.name === "month" ? 1 : undefined}
                          name={field.name}
                          required={field.required}
                          step={field.type === "number" ? "any" : undefined}
                          type={field.type === "number" ? "number" : field.type === "date" ? "datetime-local" : field.name === "password" ? "password" : "text"}
                          autoComplete={field.name === "password" ? "new-password" : undefined}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button onClick={() => setFormOpen(false)} type="button" variant="outline">Cancel</Button>
                <Button disabled={isSaving} type="submit">{isSaving ? "Saving..." : formRecord ? "Save changes" : "Create"}</Button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
      {detailTicketId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <section
            aria-labelledby="ticket-detail-title"
            aria-modal="true"
            className="my-auto max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border bg-card shadow-2xl"
            role="dialog"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between border-b bg-card p-5">
              <div>
                <h2 className="text-base font-semibold" id="ticket-detail-title">
                  {ticketDetailQuery.data?.data.ticketNumber ?? "Ticket details"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">{ticketDetailQuery.data?.data.title}</p>
              </div>
              <Button
                aria-label="Close ticket details"
                onClick={() => {
                  setDetailTicketId(null);
                  setCommentBody("");
                }}
                size="icon"
                variant="ghost"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
            {ticketDetailQuery.isLoading ? (
              <div className="space-y-3 p-5"><Skeleton className="h-16" /><Skeleton className="h-28" /></div>
            ) : ticketDetailQuery.error ? (
              <div className="p-5 text-sm text-danger">
                {ticketDetailQuery.error instanceof Error ? ticketDetailQuery.error.message : "Could not load ticket details."}
              </div>
            ) : ticketDetailQuery.data?.data ? (
              <div className="space-y-5 p-5">
                {(() => {
                  const ticket = ticketDetailQuery.data.data;
                  const countdown = ["RESOLVED", "CLOSED"].includes(ticket.status)
                    ? { label: "Ticket resolved", breached: false }
                    : formatSlaCountdown(ticket.dueAt, clockNow);
                  return (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-lg border p-3"><p className="text-[10px] text-slate-500">Status</p><div className="mt-1"><Badge>{ticket.status}</Badge></div></div>
                        <div className="rounded-lg border p-3"><p className="text-[10px] text-slate-500">Priority</p><div className="mt-1"><Badge>{ticket.priority}</Badge></div></div>
                        <div className="rounded-lg border p-3"><p className="text-[10px] text-slate-500">SLA countdown</p><p aria-live="polite" className={`mt-1 text-xs font-semibold ${countdown.breached ? "text-danger" : "text-success"}`}>{countdown.label}</p></div>
                        <div className="rounded-lg border p-3"><p className="text-[10px] text-slate-500">Created</p><p className="mt-1 text-xs font-medium">{new Date(ticket.createdAt).toLocaleString()}</p></div>
                      </div>
                      <div className="grid gap-3 text-xs sm:grid-cols-3">
                        <p><span className="text-slate-500">Requester: </span>{ticket.requester.name}</p>
                        <p><span className="text-slate-500">Assignee: </span>{ticket.assignee?.name ?? "Unassigned"}</p>
                        <p><span className="text-slate-500">Department: </span>{ticket.department?.name ?? "—"}</p>
                      </div>
                      <div className="rounded-lg bg-muted/40 p-4">
                        <h3 className="text-xs font-semibold">Description</h3>
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600 dark:text-slate-300">{ticket.description}</p>
                      </div>
                      <div>
                        <h3 className="mb-3 text-sm font-semibold">Conversation</h3>
                        {ticket.comments.length ? (
                          <ul className="space-y-3">
                            {ticket.comments.map((comment) => (
                              <li className="rounded-lg border p-3" key={comment.id}>
                                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                                  <span className="font-semibold">{comment.author.name}{comment.isInternal ? " · Internal note" : ""}</span>
                                  <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString()}</time>
                                </div>
                                <p className="mt-2 whitespace-pre-wrap text-xs leading-5">{comment.body}</p>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="rounded-lg border border-dashed p-5 text-center text-xs text-slate-500">No comments yet.</p>
                        )}
                      </div>
                      {canManageTickets ? (
                        <form className="space-y-3 border-t pt-4" onSubmit={(event) => void postTicketComment(event)}>
                          <label className="block text-xs font-medium" htmlFor="ticket-comment">Add a comment</label>
                          <textarea
                            className="min-h-20 w-full rounded-lg border bg-background p-3 text-sm"
                            id="ticket-comment"
                            maxLength={10000}
                            onChange={(event) => setCommentBody(event.target.value)}
                            required
                            value={commentBody}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="flex items-center gap-2 text-xs text-slate-500">
                              <input checked={commentIsInternal} onChange={(event) => setCommentIsInternal(event.target.checked)} type="checkbox" />
                              Internal note (visible to staff only)
                            </label>
                            <Button disabled={isPostingComment || !commentBody.trim()} size="sm" type="submit">
                              {isPostingComment ? "Posting..." : "Post comment"}
                            </Button>
                          </div>
                        </form>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}
