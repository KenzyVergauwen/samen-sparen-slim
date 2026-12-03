import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatEuro, monthsToGoal } from "@/lib/budget";
import { Progress } from "@/components/ui/progress";

export const POT_COLORS: Record<string, string> = {
  emerald: "bg-chart-1/15",
  sky: "bg-chart-2/15",
  amber: "bg-chart-3/20",
  rose: "bg-chart-4/15",
  violet: "bg-chart-5/15",
  slate: "bg-muted",
};
export const POT_COLOR_LABELS: Record<string, string> = { emerald: "Groen", sky: "Blauw", amber: "Geel", rose: "Roze", violet: "Paars", slate: "Grijs" };

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string | undefined; actions?: ReactNode }) {
  return (
    <div className="mb-6 grid gap-3 sm:flex sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-2xl border bg-card p-5 shadow-card", className)}>{children}</div>;
}

export function Kpi({ label, value, hint, tone }: { label: string; value: number; hint?: string; tone?: "positive" | "negative" }) {
  return (
    <Card className={cn(tone === "positive" && "border-success/30 bg-success-soft", tone === "negative" && "border-warning/40 bg-warning-soft")}>
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={cn("mt-2 text-2xl font-bold tabular-nums sm:text-[1.7rem]", tone === "positive" && "text-success", tone === "negative" && "text-warning")}>{formatEuro(value)}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
}

export function Money({ value, className }: { value: number; className?: string }) {
  return <span className={cn("tabular-nums", value < 0 && "font-semibold text-destructive", className)}>{formatEuro(value)}</span>;
}

export function PotIcon({ icon, color }: { icon: string; color: string }) {
  return <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg", POT_COLORS[color] ?? "bg-muted")}>{icon}</div>;
}

export function monthsText(n: number | null) {
  if (n === null) return "Geen spaaroverschot — doel niet in zicht";
  if (n === 0) return "Doel bereikt! 🎉";
  return `Nog ${n} ${n === 1 ? "maand" : "maanden"} tot doel`;
}

export function GoalCard({ name, accountName, current, goal, monthly }: { name: string; accountName: string; current: number; goal: number; monthly: number }) {
  const pct = goal > 0 ? Math.min(100, Math.max(0, (current / goal) * 100)) : 0;
  const remaining = Math.max(0, goal - current);
  return (
    <Card>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Spaardoel {formatEuro(goal)}</div>
          <h3 className="mt-1 truncate text-lg font-bold">{name}</h3>
          <div className="truncate text-xs text-muted-foreground">{accountName}</div>
        </div>
        <div className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">{Math.round(pct)}%</div>
      </div>
      <Progress value={pct} className="mt-4 h-2.5" />
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-muted-foreground">Actuele stand</dt><dd className="font-semibold tabular-nums">{formatEuro(current)}</dd></div>
        <div><dt className="text-muted-foreground">Nog te sparen</dt><dd className="font-semibold tabular-nums">{formatEuro(remaining)}</dd></div>
      </dl>
      <div className="mt-3 text-sm font-medium text-primary">{monthsText(monthsToGoal(current, goal, monthly))}</div>
    </Card>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}
