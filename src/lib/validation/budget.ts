import { normalizeMoneyInput } from "@/lib/finance-guards";
import * as z from "zod";

import { CURRENCY_CODES } from "@/lib/constants";

/** "YYYY-MM" from an <input type="month"> into the first day of that month. */
function parseMonthInput(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return new Date(year, month - 1, 1);
}

export const budgetSchema = z.object({
  categoryId: z.string().min(1, { error: "Choose a category." }),
  amount: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, {});
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    }),
  currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  period: z
    .string()
    .transform((value, ctx) => {
      const parsed = parseMonthInput(value);
      if (!parsed) {
        ctx.addIssue({ code: "custom", message: "Choose a valid month." });
        return z.NEVER;
      }
      return parsed;
    }),
});

export type BudgetInput = z.infer<typeof budgetSchema>;

/** Formats a Date as the "YYYY-MM" value an <input type="month"> expects. */
export function toMonthInputValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
