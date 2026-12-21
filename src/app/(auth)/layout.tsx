import Link from "next/link";
import { Wallet2 } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <div className="flex items-center justify-center px-6 py-10">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Wallet2 className="size-4" />
          </div>
          <span className="text-lg font-semibold tracking-tight">
            Northbook
          </span>
        </Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        {children}
      </div>
    </div>
  );
}
