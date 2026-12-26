import { TicketPriority } from "@prisma/client";
import { z } from "zod";

export const dashboardFilterSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  departmentId: z.string().min(1).max(64).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
});
