"use client";

import { useEffect } from "react";
import { applyMotionMode, readMotionMode } from "@/lib/motion-preferences";

/** Sets the saved motion preference, including after client-side navigation. */
export function MotionController() {
  useEffect(() => {
    applyMotionMode(readMotionMode());
    function syncFromAnotherTab(event: StorageEvent) {
      if (event.key === "northbook.motion.v5") document.documentElement.dataset.motion = readMotionMode();
    }
    window.addEventListener("storage", syncFromAnotherTab);
    return () => window.removeEventListener("storage", syncFromAnotherTab);
  }, []);

  return null;
}
