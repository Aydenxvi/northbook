import { format } from "date-fns";
import { Settings2 } from "lucide-react";
import { PageHeading } from "@/components/layout/page-heading";

import { requireUserRecord } from "@/server/dal";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProfileForm } from "@/components/settings/profile-form";
import { PasswordForm } from "@/components/settings/password-form";
import { ThemePicker } from "@/components/settings/theme-picker";
import { MotionPicker } from "@/components/settings/motion-picker";
import { db } from "@/server/db";
import { CategoryManager } from "@/components/settings/category-manager";

export const metadata = { title: "Settings — Northbook" };

export default async function SettingsPage() {
  const user = await requireUserRecord();
  const customCategories = await db
    .selectFrom("categories")
    .select(["id", "name", "type", "icon", "color"])
    .where("userId", "=", user.id)
    .orderBy("name", "asc")
    .execute();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeading eyebrow="PREFERENCES / 08" title="Settings"
        description="Your profile, privacy and preferred way of working."
        icon={Settings2} />

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>
            {user.email}
            {user.isDemo && (
              <Badge variant="secondary" className="ml-2">
                Demo account
              </Badge>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm name={user.name} preferredCurrency={user.preferredCurrency} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Choose how Northbook looks on this device.</CardDescription>
        </CardHeader>
        <CardContent>
          <ThemePicker />
          <div className="mt-6 border-t border-border pt-5">
            <p className="mb-1 text-sm font-semibold text-foreground">Animation intensity</p>
            <p className="mb-4 text-xs text-muted-foreground">
              Pick the amount of motion that feels comfortable. System reduced-motion settings always take priority.
            </p>
            <MotionPicker />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Custom categories</CardTitle>
          <CardDescription>Create categories for your own income and expenses. System defaults remain available.</CardDescription>
        </CardHeader>
        <CardContent><CategoryManager categories={customCategories} /></CardContent>
      </Card>

      {!user.isDemo && (
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>Update the password used to sign in.</CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
          <p>Member since {format(new Date(user.createdAt), "MMMM d, yyyy")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
