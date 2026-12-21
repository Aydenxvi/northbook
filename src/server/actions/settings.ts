"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/server/db";
import { requireUser } from "@/server/dal";
import { hashPassword, verifyPassword } from "@/lib/password";
import { profileSchema, passwordSchema } from "@/lib/validation/settings";

export type SettingsActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
} | null;

export async function updateProfileAction(
  _prevState: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    preferredCurrency: formData.get("preferredCurrency"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();

  await db
    .updateTable("users")
    .set({
      name: parsed.data.name,
      preferredCurrency: parsed.data.preferredCurrency,
      updatedAt: new Date(),
    })
    .where("id", "=", user.id)
    .execute();

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updatePasswordAction(
  _prevState: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const parsed = passwordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const user = await requireUser();

  const record = await db
    .selectFrom("users")
    .select(["passwordHash"])
    .where("id", "=", user.id)
    .executeTakeFirst();

  if (!record) {
    return { error: "User not found." };
  }

  const valid = await verifyPassword(parsed.data.currentPassword, record.passwordHash);
  if (!valid) {
    return { fieldErrors: { currentPassword: ["Current password is incorrect."] } };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  await db
    .updateTable("users")
    .set({ passwordHash, updatedAt: new Date() })
    .where("id", "=", user.id)
    .execute();

  return { success: true };
}
