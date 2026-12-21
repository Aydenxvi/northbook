import { normalizeMoneyInput, parseCalendarDate } from "@/lib/finance-guards";
import * as z from "zod";

export const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  accountId: z.string().min(1, { error: "Choose an account." }),
  categoryId: z.string().optional(),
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
  merchant: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).optional(),
  tags: z.string().optional(),
});

export type TransactionInput = z.infer<typeof transactionSchema>;

export const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, { error: "Choose a source account." }),
    toAccountId: z.string().min(1, { error: "Choose a destination account." }),
    fromAmount: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, {});
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    }),
    toAmount: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, {});
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    })
      .optional(),
    date: z.string().transform((value, ctx) => {
      const date = parseCalendarDate(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: "Choose a valid calendar date." });
        return z.NEVER;
      }
      return date;
    }),
    description: z.string().trim().max(300).optional(),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    error: "Choose two different accounts.",
    path: ["toAccountId"],
  });

export type TransferInput = z.infer<typeof transferSchema>;

/** Parses the comma-separated tags text input into a clean, deduped list. */
export function parseTags(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const tag = part.trim();
    if (tag) seen.add(tag);
  }
  return [...seen];
}
