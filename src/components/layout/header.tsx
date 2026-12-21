import { CalendarDays } from "lucide-react";
import { format } from "date-fns";
import { MobileNav } from "@/components/layout/mobile-nav";
import { CommandMenu } from "@/components/layout/command-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { AddTransactionButton } from "@/components/transactions/add-transaction-button";
import type { AccountOption, CategoryOption } from "@/components/transactions/transaction-form-dialog";

export function Header({
  name,
  email,
  image,
  isDemo,
  quickAccounts,
  quickCategories,
}: {
  name: string;
  email: string;
  image?: string | null;
  isDemo?: boolean;
  quickAccounts: AccountOption[];
  quickCategories: CategoryOption[];
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-sm sm:px-6">
      <MobileNav />
      <div className="min-w-0 flex-1"><CommandMenu /></div>
      <span className="nb-header-date hidden items-center gap-2 text-xs text-muted-foreground lg:inline-flex"><CalendarDays className="size-4" />{format(new Date(), "MMM d, yyyy")}</span>
      <div className="flex items-center gap-2">
        <span className="hidden sm:inline-flex"><AddTransactionButton accounts={quickAccounts} categories={quickCategories} compact /></span>
        <ThemeToggle />
        <UserMenu name={name} email={email} image={image} isDemo={isDemo} />
      </div>
    </header>
  );
}
