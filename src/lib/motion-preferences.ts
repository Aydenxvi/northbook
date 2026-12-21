/** Local visual preference only. Finance data and account settings are unaffected. */
export const MOTION_STORAGE_KEY = "northbook.motion.v5";
export const MOTION_MODES = ["expressive", "calm", "off"] as const;
export type MotionMode = (typeof MOTION_MODES)[number];

export function isMotionMode(value: unknown): value is MotionMode {
  return typeof value === "string" && MOTION_MODES.includes(value as MotionMode);
}

export function readMotionMode(): MotionMode {
  if (typeof window === "undefined") return "expressive";
  try {
    const saved = window.localStorage.getItem(MOTION_STORAGE_KEY);
    return isMotionMode(saved) ? saved : "expressive";
  } catch {
    return "expressive";
  }
}

export function applyMotionMode(mode: MotionMode): void {
  if (typeof window === "undefined") return;
  document.documentElement.dataset.motion = mode;
  try {
    window.localStorage.setItem(MOTION_STORAGE_KEY, mode);
  } catch {
    // Motion preferences are non-critical; private browsing can block storage.
  }
  window.dispatchEvent(new CustomEvent("northbook:motion-change", { detail: mode }));
}
