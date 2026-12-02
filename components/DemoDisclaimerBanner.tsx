import { Info } from "lucide-react";
import { CLINIC } from "@/lib/clinic";

export function DemoDisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="Educational demonstration notice"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-950 sm:text-sm"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{CLINIC.demoDisclaimer}</span>
      </div>
    </div>
  );
}
