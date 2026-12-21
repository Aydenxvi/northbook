"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Uses the browser's native Save as PDF. No server-side PDF dependency. */
export function PrintReportButton() {
  return <Button type="button" variant="outline" onClick={() => window.print()}>
    <Printer className="size-4" /> Print / Save PDF
  </Button>;
}
