import { normalizeMoneyInput, parseCalendarDate } from "@/lib/finance-guards";
import * as z from "zod";

const FREQUENCY_VALUES = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;

export const recurringSchema = z
  .object({
    accountId: z.string().min(1, { error: "Choose an account." }),
    categoryId: z.string().optional(),
    type: z.enum(["INCOME", "EXPENSE"]),
    amount: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, {});
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    }),
    merchant: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => v || undefined),
    description: z
      .string()
      .trim()
      .max(300)
      .optional()
      .transform((v) => v || undefined),
    frequency: z.enum(FREQUENCY_VALUES),
    startDate: z.string().transform((value, ctx) => {
      const date = parseCalendarDate(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: "Choose a valid calendar date." });
        return z.NEVER;
      }
      return date;
    }),
    endDate: z.string().transform((value, ctx) => {
      const date = parseCalendarDate(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: "Choose a valid calendar date." });
        return z.NEVER;
      }
      return date;
    }).optional(),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    error: "End date must be on or after the start date.",
    path: ["endDate"],
  });

export type RecurringInput = z.infer<typeof recurringSchema>;
