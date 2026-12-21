import { normalizeMoneyInput, parseCalendarDate } from "@/lib/finance-guards";
import * as z from "zod";

import { CURRENCY_CODES } from "@/lib/constants";

export const goalSchema = z.object({
  name: z.string().trim().min(1, { error: "Name is required." }).max(80),
  description: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
  targetAmount: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, {});
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    }),
  currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  targetDate: z.string().transform((value, ctx) => {
      const date = parseCalendarDate(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: "Choose a valid calendar date." });
        return z.NEVER;
      }
      return date;
    }).optional(),
  icon: z.string().min(1).max(40).default("piggy-bank"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: "Invalid color." }),
});

export type GoalInput = z.infer<typeof goalSchema>;

export const allocationSchema = z.object({
  goalId: z.string().min(1),
  direction: z.enum(["DEPOSIT", "WITHDRAW"]),
  amount: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, {});
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    }),
  date: z.string().transform((value, ctx) => {
      const date = parseCalendarDate(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: "Choose a valid calendar date." });
        return z.NEVER;
      }
      return date;
    }),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
});

export type AllocationInput = z.infer<typeof allocationSchema>;
