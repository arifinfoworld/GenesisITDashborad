import { applicationHandlers } from "@/lib/api/collections/applications";

export const GET = applicationHandlers.get;
export const PATCH = applicationHandlers.update;
export const DELETE = applicationHandlers.remove;
