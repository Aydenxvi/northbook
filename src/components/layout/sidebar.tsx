"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronsLeft, ChevronsRight, Wallet2 } from "lucide-react";

import { version } from "../../../package.json";
import { cn } from "@/lib/utils";
import { useMounted } from "@/lib/use-mounted";
import { sidebarCollapsedStore } from "@/lib/sidebar-collapsed-store";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function Sidebar() {
  const collapsed = useSyncExternalStore(
    sidebarCollapsedStore.subscribe,
    sidebarCollapsedStore.getSnapshot,
    sidebarCollapsedStore.getServerSnapshot
  );
  const mounted = useMounted();

  function toggle() {
    sidebarCollapsedStore.set(!collapsed);
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300 md:flex",
        collapsed ? "w-[76px]" : "w-[264px]",
        !mounted && "duration-0"
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-sidebar-border px-4",
          collapsed && "justify-center px-2"
        )}
      >
        <Link href="/dashboard" className="flex items-center gap-2 overflow-hidden">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_6px_24px_rgba(34,197,160,.22)]">
            <Wallet2 className="size-4" />
          </div>
          {!collapsed && (
            <span className="nb-brand-wordmark truncate text-lg font-semibold tracking-tight text-sidebar-foreground">
              Northbook<span className="nb-brand-dot">.</span>
            </span>
          )}
        </Link>
      </div>

      {!collapsed && <div className="nb-sidebar-caption">WORKSPACE</div>}
      <SidebarNav collapsed={collapsed} />

      {!collapsed && <div className="nb-sidebar-note"><span className="nb-sidebar-note-dot" /> Your private finance workspace <span className="nb-sidebar-note-version">v{version}</span></div>}
      <div className="border-t border-sidebar-border p-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={toggle}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              {collapsed ? (
                <ChevronsRight className="size-[18px]" />
              ) : (
                <>
                  <ChevronsLeft className="size-[18px]" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </TooltipTrigger>
          {collapsed && <TooltipContent side="right">Expand sidebar</TooltipContent>}
        </Tooltip>
      </div>
    </aside>
  );
}
