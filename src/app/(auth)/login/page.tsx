import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in — Northbook",
};

export default function LoginPage() {
  return <LoginForm />;
}
