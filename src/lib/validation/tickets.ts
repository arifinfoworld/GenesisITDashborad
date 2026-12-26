import { TicketPriority, TicketStatus, TicketType } from "@prisma/client";
import { z } from "zod";
import { listQuerySchema } from "@/lib/validation/common";

export const ticketListQuerySchema = listQuerySchema.extend({
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  departmentId: z.string().max(64).optional(),
  assigneeId: z.string().max(64).optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "priority", "status", "ticketNumber"]).default("createdAt"),
});

export const ticketCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(1).max(10000),
  type: z.nativeEnum(TicketType),
  priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
  assigneeId: z.string().max(64).nullable().optional(),
  departmentId: z.string().max(64).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
});

export const ticketUpdateSchema = ticketCreateSchema.partial().extend({
  status: z.nativeEnum(TicketStatus).optional(),
});

export const ticketBulkUpdateSchema = z.object({
  ids: z.array(z.string().min(1).max(64)).min(1).max(100),
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  assigneeId: z.string().max(64).nullable().optional(),
})
  .refine((value) => value.status !== undefined || value.priority !== undefined || value.assigneeId !== undefined, {
    message: "At least one field to update is required.",
  })
  .refine((value) => new Set(value.ids).size === value.ids.length, {
    message: "Ticket ids must be unique.",
  });

export const ticketCommentSchema = z.object({
  body: z.string().trim().min(1).max(10000),
  isInternal: z.boolean().default(false),
});
