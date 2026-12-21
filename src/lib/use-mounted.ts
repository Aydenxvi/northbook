import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * True only once this component has hydrated on the client. Used instead of
 * the classic `useState(false) + useEffect(() => setMounted(true))` pattern,
 * which synchronously calls setState inside an effect (flagged by
 * react-hooks/set-state-in-effect) — useSyncExternalStore's
 * server/client snapshot split gives the same SSR-safe "mounted yet?" flag
 * without an effect at all.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
