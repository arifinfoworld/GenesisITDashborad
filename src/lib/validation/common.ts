import { z } from "zod";

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
});

export const idSchema = z.string().min(1).max(64);
