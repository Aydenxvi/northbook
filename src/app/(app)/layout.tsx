import { requireUserRecord } from "@/server/dal";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { DemoBanner } from "@/components/layout/demo-banner";
import { PageTransition } from "@/components/layout/page-transition";
import { db } from "@/server/db";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUserRecord();
  const [quickAccounts, quickCategories] = await Promise.all([
    db.selectFrom("finance_accounts").select(["id", "name", "currency"])
      .where("userId", "=", user.id).where("isArchived", "=", false).orderBy("createdAt", "asc").execute(),
    db.selectFrom("categories").select(["id", "name", "type"])
      .where((eb) => eb.or([eb("userId", "=", user.id), eb("userId", "is", null)]))
      .orderBy("name", "asc").execute(),
  ]);

  return (
    <div className="nb-app flex min-h-svh bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        {user.isDemo && <DemoBanner />}
        <Header
          name={user.name}
          email={user.email}
          image={user.image}
          isDemo={user.isDemo}
          quickAccounts={quickAccounts}
          quickCategories={quickCategories}
        />
        <main className="nb-main flex-1 px-4 py-7 sm:px-6 lg:px-9"><PageTransition>{children}</PageTransition></main>
      </div>
    </div>
  );
}
