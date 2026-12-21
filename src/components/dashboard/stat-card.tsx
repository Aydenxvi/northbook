import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  icon: Icon,
  changePct,
  changeLabel,
  tone = "neutral",
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  changePct?: number | null;
  changeLabel?: string;
  tone?: "neutral" | "good" | "bad";
}) {
  const hasChange = typeof changePct === "number" && Number.isFinite(changePct);
  const positive = hasChange && changePct! >= 0;
  // For an expense stat, a rise is bad and a fall is good — the caller flips
  // `tone` to "bad" for that card so the arrow color means the right thing.
  const changeIsGood = tone === "bad" ? !positive : positive;

  return (
    <Card className="nb-stat-card">
      <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium tracking-wide text-muted-foreground">{label}</span>
          <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary nb-stat-icon">
            <Icon className="size-4" />
          </div>
        </div>
        <span className="text-[clamp(1.4rem,2vw,2rem)] font-semibold tracking-tight tabular-nums text-foreground">
          {value}
        </span>
        {hasChange && (
          <div className="flex items-center gap-1 text-xs">
            <span
              className={cn(
                "flex items-center gap-0.5 font-medium",
                changeIsGood ? "text-success" : "text-destructive"
              )}
            >
              {positive ? (
                <ArrowUpRight className="size-3.5" />
              ) : (
                <ArrowDownRight className="size-3.5" />
              )}
              {Math.abs(changePct!).toFixed(1)}%
            </span>
            <span className="text-muted-foreground">{changeLabel}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
