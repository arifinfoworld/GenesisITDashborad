import { cloudCostHandlers } from "@/lib/api/collections/cloud-costs";

export const GET = cloudCostHandlers.get;
export const PATCH = cloudCostHandlers.update;
export const DELETE = cloudCostHandlers.remove;
