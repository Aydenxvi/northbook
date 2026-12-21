// Central currency + category registry. Adding a new currency or default
// category is a one-line change here — nothing else in the app hardcodes
// these lists, satisfying the "easy to extend" requirement.

export interface CurrencyMeta {
  code: string;
  name: string;
  symbol: string;
  decimals: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: "USD", name: "US Dollar", symbol: "$", decimals: 2 },
  { code: "EUR", name: "Euro", symbol: "€", decimals: 2 },
  { code: "TRY", name: "Turkish Lira", symbol: "₺", decimals: 2 },
  { code: "KGS", name: "Kyrgyz Som", symbol: "с", decimals: 2 },
  { code: "GBP", name: "British Pound", symbol: "£", decimals: 2 },
];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code) as [
  string,
  ...string[],
];

export function getCurrencyMeta(code: string): CurrencyMeta {
  return (
    CURRENCIES.find((c) => c.code === code) ?? {
      code,
      name: code,
      symbol: code,
      decimals: 2,
    }
  );
}

export const ACCOUNT_TYPES = [
  { value: "CASH", label: "Cash", icon: "banknote" },
  { value: "DEBIT_CARD", label: "Debit Card", icon: "credit-card" },
  { value: "CREDIT_CARD", label: "Credit Card", icon: "credit-card" },
  { value: "SAVINGS", label: "Savings", icon: "piggy-bank" },
  { value: "DIGITAL_WALLET", label: "Digital Wallet", icon: "wallet" },
  { value: "CUSTOM", label: "Custom", icon: "layers" },
] as const;

export const ACCOUNT_COLORS = [
  "#10b981",
  "#14b8a6",
  "#3b82f6",
  "#8b5cf6",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#6366f1",
];

export const RECURRING_FREQUENCIES = [
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "YEARLY", label: "Yearly" },
] as const;

export const DEFAULT_EXPENSE_CATEGORIES: Array<{
  name: string;
  icon: string;
  color: string;
}> = [
  { name: "Food & Dining", icon: "utensils", color: "#f59e0b" },
  { name: "Transportation", icon: "car", color: "#3b82f6" },
  { name: "Shopping", icon: "shopping-bag", color: "#ec4899" },
  { name: "Entertainment", icon: "clapperboard", color: "#8b5cf6" },
  { name: "Education", icon: "graduation-cap", color: "#06b6d4" },
  { name: "Housing", icon: "home", color: "#14b8a6" },
  { name: "Subscriptions", icon: "repeat", color: "#6366f1" },
  { name: "Healthcare", icon: "heart-pulse", color: "#ef4444" },
  { name: "Utilities", icon: "plug", color: "#f97316" },
  { name: "Travel", icon: "plane", color: "#0ea5e9" },
  { name: "Other", icon: "more-horizontal", color: "#6b7280" },
];

export const DEFAULT_INCOME_CATEGORIES: Array<{
  name: string;
  icon: string;
  color: string;
}> = [
  { name: "Salary", icon: "briefcase", color: "#10b981" },
  { name: "Freelance", icon: "laptop", color: "#14b8a6" },
  { name: "Investments", icon: "trending-up", color: "#3b82f6" },
  { name: "Gifts", icon: "gift", color: "#ec4899" },
  { name: "Other Income", icon: "more-horizontal", color: "#6b7280" },
];
