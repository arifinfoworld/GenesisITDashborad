import { applicationHandlers } from "@/lib/api/collections/applications";

export const GET = applicationHandlers.list;
export const POST = applicationHandlers.create;
