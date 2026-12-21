"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { NAV_ITEMS, SETTINGS_NAV_ITEM } from "@/lib/nav";

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function keepFocusInside(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables?.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", keepFocusInside);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keepFocusInside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function go(href: string) {
    router.push(href as never);
    setOpen(false);
  }

  return (
    <>
      <button
        ref={triggerRef}
        onClick={() => setOpen(true)}
        className="nb-command-trigger flex w-full max-w-sm items-center gap-2 rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm text-muted-foreground shadow-sm transition-colors hover:border-ring/40"
      >
        <Search className="size-4" />
        <span className="hidden sm:inline">Search pages…</span>
        <span className="sm:hidden">Search</span>
        <kbd className="ml-auto hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          role="presentation"
          className="nb-command-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[15vh] backdrop-blur-[2px]"
          onClick={close}
        >
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation"
            className="nb-command-panel w-full max-w-lg overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <Command label="Navigate" className="flex flex-col">
              <div className="flex items-center gap-2 border-b border-border px-3">
                <Search className="size-4 text-muted-foreground" />
                <Command.Input
                  autoFocus
                  placeholder="Jump to a page…"
                  className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Navigate</p>
                <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
                  No results found.
                </Command.Empty>
                {[...NAV_ITEMS, SETTINGS_NAV_ITEM].map((item) => (
                  <Command.Item
                    key={item.href}
                    value={item.label}
                    onSelect={() => go(item.href)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground",
                      "data-[selected=true]:bg-muted"
                    )}
                  >
                    <item.icon className="size-4 text-muted-foreground" />
                    {item.label}
                  </Command.Item>
                ))}
                <p className="mt-2 border-t border-border px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Quick filters</p>
                <Command.Item value="Review expenses" onSelect={() => go("/transactions?type=EXPENSE")} className="nb-command-item flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-muted">Expenses</Command.Item>
                <Command.Item value="Review income" onSelect={() => go("/transactions?type=INCOME")} className="nb-command-item flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-muted">Income</Command.Item>
                <Command.Item value="Review transfers" onSelect={() => go("/transactions?type=TRANSFER")} className="nb-command-item flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-muted">Transfers</Command.Item>
              </Command.List>
            </Command>
          </div>
        </div>
      )}
    </>
  );
}
