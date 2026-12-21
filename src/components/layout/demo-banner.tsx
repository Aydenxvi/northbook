import { Sparkles } from "lucide-react";
import Link from "next/link";

export function DemoBanner() {
  return (
    <div className="flex items-center justify-center gap-2 bg-primary/10 px-4 py-2 text-center text-xs font-medium text-primary">
      <Sparkles className="size-3.5" />
      <span>
        You&apos;re viewing a demo account with fictional sample data.
      </span>
      <Link href="/register" className="underline underline-offset-2">
        Create your own account
      </Link>
    </div>
  );
}
