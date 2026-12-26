import { departmentHandlers } from "@/lib/api/collections/departments";

export const GET = departmentHandlers.get;
export const PATCH = departmentHandlers.update;
export const DELETE = departmentHandlers.remove;
