"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { requireUser } from "@/server/dal";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(48, "Keep names under 49 characters."),
  type: z.enum(["INCOME", "EXPENSE"]),
  icon: z.enum(["tag", "utensils", "car", "shopping-bag", "home", "briefcase", "graduation-cap", "heart-pulse", "gift", "plane", "laptop", "repeat"]),
  color: z.enum(["#24a780", "#3b82f6", "#e19d45", "#de667a", "#916cd2", "#6b7280"]),
});

export type CategoryActionState = {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
} | null;

function refreshCategoryPages() {
  for (const path of ["/settings", "/transactions", "/budgets", "/analytics", "/dashboard", "/reports", "/recurring"]) {
    revalidatePath(path);
  }
}

export async function createCategoryAction(_previous: CategoryActionState, formData: FormData): Promise<CategoryActionState> {
  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    icon: formData.get("icon"),
    color: formData.get("color"),
  });
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  const user = await requireUser();
  const duplicate = await db.selectFrom("categories").select("id")
    .where("userId", "=", user.id)
    .where("type", "=", parsed.data.type)
    .where("name", "=", parsed.data.name)
    .executeTakeFirst();
  if (duplicate) return { error: "A category with this name and type already exists." };

  try {
    await db.insertInto("categories").values({
      id: newId(), userId: user.id, name: parsed.data.name,
      type: parsed.data.type, color: parsed.data.color,
      icon: parsed.data.icon, isSystem: false,
    }).execute();
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "23505") {
      return { error: "This category already exists." };
    }
    throw err;
  }
  refreshCategoryPages();
  return { success: true };
}

export async function deleteCategoryAction(categoryId: string): Promise<{ success?: boolean; error?: string }> {
  const user = await requireUser();
  if (typeof categoryId !== "string" || !categoryId) return { error: "Missing category." };

  const ownCategory = await db.selectFrom("categories").select("id")
    .where("id", "=", categoryId).where("userId", "=", user.id).where("isSystem", "=", false)
    .executeTakeFirst();
  if (!ownCategory) return { error: "Category not found or cannot be deleted." };

  // Do not silently delete or recategorize historical financial records.
  const [usedTransaction, usedBudget, usedRecurring] = await Promise.all([
    db.selectFrom("transactions").select("id").where("userId", "=", user.id).where("categoryId", "=", categoryId).executeTakeFirst(),
    db.selectFrom("budgets").select("id").where("userId", "=", user.id).where("categoryId", "=", categoryId).executeTakeFirst(),
    db.selectFrom("recurring_rules").select("id").where("userId", "=", user.id).where("categoryId", "=", categoryId).executeTakeFirst(),
  ]);
  if (usedTransaction || usedBudget || usedRecurring) {
    return { error: "This category is used by transactions, budgets, or recurring rules. Reassign those entries before deleting it." };
  }

  try {
    const result = await db.deleteFrom("categories").where("id", "=", categoryId)
      .where("userId", "=", user.id).where("isSystem", "=", false).executeTakeFirst();
    if (result.numDeletedRows === BigInt(0)) return { error: "Category not found." };
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "23503") {
      return { error: "This category is still in use and cannot be deleted." };
    }
    throw err;
  }
  refreshCategoryPages();
  return { success: true };
}
