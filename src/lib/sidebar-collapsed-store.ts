"use client";

// A tiny external store for the sidebar's collapsed flag, persisted to
// localStorage. Implemented as a useSyncExternalStore source (rather than
// useState + a useEffect that reads localStorage and calls setState) so the
// read has no effect-based setState call at all.

const STORAGE_KEY = "northbook:sidebar-collapsed";

type Listener = () => void;
const listeners = new Set<Listener>();
let cached: boolean | null = null;

function read(): boolean {
  if (cached !== null) return cached;
  cached =
    typeof window !== "undefined" &&
    window.localStorage.getItem(STORAGE_KEY) === "1";
  return cached;
}

export const sidebarCollapsedStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(): boolean {
    return read();
  },
  getServerSnapshot(): boolean {
    return false;
  },
  set(value: boolean) {
    cached = value;
    try {
      window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
    } catch {
      // Ignore (private browsing, storage disabled, etc.) — the in-memory
      // cache still keeps the toggle working for the rest of the session.
    }
    listeners.forEach((listener) => listener());
  },
};
