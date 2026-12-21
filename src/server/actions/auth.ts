"use server";

import { AuthError } from "next-auth";

import { signIn } from "@/auth";
import { db } from "@/server/db";
import { newId } from "@/server/db/id";
import { hashPassword } from "@/lib/password";
import { registerSchema, loginSchema } from "@/lib/validation/auth";

export type AuthActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
} | null;

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { name, email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existing = await db
    .selectFrom("users")
    .select("id")
    .where("email", "=", normalizedEmail)
    .executeTakeFirst();

  if (existing) {
    return {
      fieldErrors: { email: ["An account with this email already exists."] },
    };
  }

  const passwordHash = await hashPassword(password);

  await db
    .insertInto("users")
    .values({
      id: newId(),
      name,
      email: normalizedEmail,
      passwordHash,
    })
    .execute();

  try {
    await signIn("credentials", {
      email: normalizedEmail,
      password,
      redirectTo: "/dashboard",
    });
  } catch (err) {
    // NextAuth throws a NEXT_REDIRECT "error" on success — let it propagate.
    if (err && typeof err === "object" && "digest" in err) {
      throw err;
    }
    if (err instanceof AuthError) {
      return { error: "Account created, but automatic sign-in failed. Please log in." };
    }
    throw err;
  }

  return null;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) {
      throw err;
    }
    if (err instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    throw err;
  }

  return null;
}
