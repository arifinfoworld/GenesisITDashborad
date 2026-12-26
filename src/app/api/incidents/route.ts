import { incidentHandlers } from "@/lib/api/collections/incidents";

export const GET = incidentHandlers.list;
export const POST = incidentHandlers.create;
