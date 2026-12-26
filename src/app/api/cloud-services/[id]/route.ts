import { cloudServiceHandlers } from "@/lib/api/collections/cloud-services";

export const GET = cloudServiceHandlers.get;
export const PATCH = cloudServiceHandlers.update;
export const DELETE = cloudServiceHandlers.remove;
