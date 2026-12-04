import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentMonth, formatMonth, shiftMonth } from "@/lib/budget";

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-1 rounded-xl border bg-card p-1 shadow-card sm:justify-start">
      <Button type="button" variant="ghost" size="icon" aria-label="Vorige maand" onClick={() => onChange(shiftMonth(month, -1))}><ChevronLeft /></Button>
      <div className="flex min-w-0 items-center justify-center gap-2 px-1 text-sm font-semibold capitalize">
        <CalendarDays className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
        <span className="truncate">{formatMonth(month)}</span>
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label="Volgende maand" onClick={() => onChange(shiftMonth(month, 1))}><ChevronRight /></Button>
      {month !== currentMonth() && <Button type="button" variant="ghost" size="sm" className="hidden md:inline-flex" onClick={() => onChange(currentMonth())}>Deze maand</Button>}
    </div>
  );
}
