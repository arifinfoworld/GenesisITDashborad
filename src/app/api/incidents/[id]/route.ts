import { incidentHandlers } from "@/lib/api/collections/incidents";

export const GET = incidentHandlers.get;
export const PATCH = incidentHandlers.update;
export const DELETE = incidentHandlers.remove;
