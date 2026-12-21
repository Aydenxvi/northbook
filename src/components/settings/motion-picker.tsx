"use client";

import { useSyncExternalStore } from "react";
import { Check, Sparkles, Waves, Ban } from "lucide-react";
import { applyMotionMode, readMotionMode } from "@/lib/motion-preferences";
import { cn } from "@/lib/utils";

const options = [
  { value: "expressive", label: "Expressive", detail: "Soft pop-ins, lifts, transitions and moving accents", icon: Sparkles },
  { value: "calm", label: "Calm", detail: "Subtle, shorter transitions with minimal movement", icon: Waves },
  { value: "off", label: "Off", detail: "Disable decorative animations on this device", icon: Ban },
] as const;

export function MotionPicker() {
  const mode = useSyncExternalStore(
    (notify) => {
      window.addEventListener("northbook:motion-change", notify);
      window.addEventListener("storage", notify);
      return () => {
        window.removeEventListener("northbook:motion-change", notify);
        window.removeEventListener("storage", notify);
      };
    },
    readMotionMode,
    () => "expressive" as const
  );

  return (
    <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Animation intensity">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = mode === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => applyMotionMode(opt.value)}
            className={cn(
              "nb-motion-choice relative flex min-h-29 flex-col items-start gap-2 rounded-xl border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              active ? "border-primary bg-primary/7" : "border-border bg-card hover:border-primary/35"
            )}
          >
            <span className="flex w-full items-center justify-between">
              <Icon className={cn("size-5", active ? "text-primary" : "text-muted-foreground")} />
              {active && <Check className="size-4 text-primary" aria-hidden="true" />}
            </span>
            <span className="text-sm font-semibold text-foreground">{opt.label}</span>
            <span className="text-xs leading-relaxed text-muted-foreground">{opt.detail}</span>
          </button>
        );
      })}
    </div>
  );
}
