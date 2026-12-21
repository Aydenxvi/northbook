"use client";

import { useSyncExternalStore } from "react";
import { useReducedMotion } from "framer-motion";
import { readMotionMode, type MotionMode } from "@/lib/motion-preferences";

function subscribe(onChange: () => void) {
  window.addEventListener("northbook:motion-change", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("northbook:motion-change", onChange);
    window.removeEventListener("storage", onChange);
  };
}
const serverSnapshot = (): MotionMode => "expressive";

export function useChartMotion() {
  const mode = useSyncExternalStore(subscribe, readMotionMode, serverSnapshot);
  const reducedMotion = useReducedMotion();
  return {
    animate: !reducedMotion && mode !== "off",
    duration: mode === "calm" ? 350 : 950,
  };
}
