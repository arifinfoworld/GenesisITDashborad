import { slaPolicyHandlers } from "@/lib/api/collections/sla-policies";

export const GET = slaPolicyHandlers.get;
export const PATCH = slaPolicyHandlers.update;
export const DELETE = slaPolicyHandlers.remove;
