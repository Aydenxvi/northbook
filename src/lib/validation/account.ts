import { normalizeMoneyInput } from "@/lib/finance-guards";
import * as z from "zod";

import { CURRENCY_CODES } from "@/lib/constants";

const ACCOUNT_TYPE_VALUES = [
  "CASH",
  "DEBIT_CARD",
  "CREDIT_CARD",
  "SAVINGS",
  "DIGITAL_WALLET",
  "CUSTOM",
] as const;

export const accountSchema = z.object({
  name: z.string().trim().min(1, { error: "Name is required." }).max(80),
  type: z.enum(ACCOUNT_TYPE_VALUES),
  currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  initialBalance: z.string().transform((value, ctx) => {
      const result = normalizeMoneyInput(value, { allowNegative: true, allowZero: true });
      if (result === null) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 4 decimal places)." });
        return z.NEVER;
      }
      return result;
    }),
  icon: z.string().min(1).max(40).default("wallet"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: "Invalid color." }),
});

export type AccountInput = z.infer<typeof accountSchema>;
