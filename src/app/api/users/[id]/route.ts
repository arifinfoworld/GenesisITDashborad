import { userHandlers } from "@/lib/api/collections/users";

export const GET = userHandlers.get;
export const PATCH = userHandlers.update;
export const DELETE = userHandlers.remove;
