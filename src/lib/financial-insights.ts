export interface Insight {
  id: string;
  title: string;
  detail: string;
  tone: "good" | "warning" | "neutral";
}

export interface InsightInput {
  hasTransactions: boolean;
  expenseChangePct: number | null;
  incomeChangePct: number | null;
  savingsRatePct: number | null;
  topCategory?: { name: string; sharePct: number } | null;
}

export function createFinancialInsights(input: InsightInput): Insight[] {
  if (!input.hasTransactions) return [];
  const insights: Insight[] = [];
  const expense = input.expenseChangePct;
  if (expense !== null && Number.isFinite(expense) && Math.abs(expense) >= 10) {
    insights.push({
      id: "expenses",
      title: expense > 0 ? "Spending increased" : "Spending decreased",
      detail: `Expenses were ${Math.abs(expense).toFixed(1)}% ${expense > 0 ? "higher" : "lower"} than the preceding period of equal length.`,
      tone: expense > 0 ? "warning" : "good",
    });
  }
  const income = input.incomeChangePct;
  if (income !== null && Number.isFinite(income) && Math.abs(income) >= 10) {
    insights.push({
      id: "income",
      title: income > 0 ? "Income grew" : "Income declined",
      detail: `Recorded income was ${Math.abs(income).toFixed(1)}% ${income > 0 ? "higher" : "lower"} than in the preceding period.`,
      tone: income > 0 ? "good" : "warning",
    });
  }
  const savings = input.savingsRatePct;
  if (savings !== null && Number.isFinite(savings)) {
    insights.push({
      id: "savings",
      title: savings >= 0 ? "Savings progress" : "Spending exceeded income",
      detail: savings >= 0
        ? `${savings.toFixed(1)}% of this period's recorded income remained after expenses.`
        : `Expenses exceeded recorded income by ${Math.abs(savings).toFixed(1)}% of income for this period.`,
      tone: savings >= 20 ? "good" : savings < 0 ? "warning" : "neutral",
    });
  }
  if (input.topCategory && input.topCategory.sharePct >= 30) {
    insights.push({
      id: "category",
      title: "Largest spending category",
      detail: `${input.topCategory.name} made up ${input.topCategory.sharePct.toFixed(1)}% of recorded expenses.`,
      tone: "neutral",
    });
  }
  return insights.slice(0, 4);
}
