import { serverHandlers } from "@/lib/api/collections/servers";

export const GET = serverHandlers.get;
export const PATCH = serverHandlers.update;
export const DELETE = serverHandlers.remove;
