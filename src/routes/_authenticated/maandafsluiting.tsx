import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, ExternalLink, Landmark, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold } from "@/hooks/use-household";
import { activePots, currentMonth, formatEuro, formatMonth, incomesForMonth, isMonthKey, totals, transferPlan } from "@/lib/budget";
import { Card, EmptyState, Kpi, Money, PageHeader } from "@/components/app/ui";
import { MonthPicker } from "@/components/app/month-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/_authenticated/maandafsluiting")({
  validateSearch: (search: Record<string, unknown>): { month?: string } => isMonthKey(search["month"]) ? { month: search["month"] } : {},
  head: () => ({ meta: [
    { title: "Maandafsluiting — Potjes" },
    { name: "description", content: "Controleer jullie overstortingsplan en verdeel inkomsten en spaaroverschot." },
    { property: "og:title", content: "Maandafsluiting — Potjes" },
    { property: "og:description", content: "Controleer jullie overstortingsplan en verdeel inkomsten en spaaroverschot." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: MonthClosePage,
});

function MonthClosePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const month = search.month ?? currentMonth();
  const { household, accounts, pots, incomes, allocations } = useHousehold();
  const active = activePots(pots);
  const monthIncomes = incomesForMonth(incomes, month);
  const t = totals(monthIncomes, active);
  const plan = transferPlan(accounts, active, monthIncomes);
  const closed = allocations.find((a) => a.month === month);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  useEffect(() => setChecked({}), [month]);
  const allChecked = plan.length > 0 && plan.every((item) => checked[item.accountId]);

  function changeMonth(next: string) {
    void navigate({ to: "/maandafsluiting", search: { month: next }, replace: true });
  }

  async function confirm() {
    if (!household || !allChecked || closed) return;
    setBusy(true);
    const { error } = await supabase.rpc("confirm_month_allocation", { _hid: household.id, _month: month });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`${formatMonth(month)} is afgesloten — alle bedragen zijn verdeeld`);
    void qc.invalidateQueries({ queryKey: ["household"] });
  }

  return (
    <>
      <PageHeader title="Maandafsluiting" subtitle="Eén vast moment om jullie potjes aan te vullen en het spaaroverschot 50/50 te verdelen." />
      <div className="mb-6"><MonthPicker month={month} onChange={changeMonth} /></div>
      {closed && <div className="mb-6 flex items-start gap-3 rounded-2xl border border-success/30 bg-success-soft p-4 text-sm"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" /><div><strong>{formatMonth(month)} is al afgesloten.</strong><p className="mt-1 text-muted-foreground">Totaal verdeeld: {formatEuro(closed.total)}. Een tweede afsluiting van dezelfde maand is geblokkeerd.</p></div></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Inkomsten" value={t.income} />
        <Kpi label="Naar potjes" value={t.budgeted} />
        <Kpi label="Spaaroverschot" value={t.surplus} tone={t.surplus >= 0 ? "positive" : "negative"} />
        <Kpi label="Per partner" value={t.perPerson} />
      </div>
      {t.surplus < 0 && <div className="mt-4 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">Je maandbudgetten zijn {formatEuro(Math.abs(t.surplus))} hoger dan de inkomsten. Er wordt geen persoonlijk spaaroverschot verdeeld.</div>}

      <div className="mt-8 space-y-5">
        <section>
          <StepHeading number={1} title="Controleer de inkomsten" />
          <Card>
            {monthIncomes.length ? <><ul className="mb-4 space-y-2">{monthIncomes.map((i) => <li key={i.id} className="flex justify-between gap-4 text-sm"><span>{i.name}</span><Money value={i.amount} className="font-semibold" /></li>)}</ul><Button asChild variant="outline" size="sm"><Link to="/budget" search={{ month }}>Inkomsten aanpassen<ExternalLink /></Link></Button></> : <EmptyState title="Geen inkomsten voor deze maand" text="Voeg eerst inkomsten toe of kopieer vorige maand." action={<Button asChild size="sm"><Link to="/budget" search={{ month }}>Naar inkomsten</Link></Button>} />}
          </Card>
        </section>

        <section>
          <StepHeading number={2} title="Voer de echte bankoverschrijvingen uit" />
          <div className="space-y-3">
            {plan.length ? plan.map((item) => <Card key={item.accountId} className="p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox checked={checked[item.accountId] ?? false} onCheckedChange={(v) => setChecked((s) => ({ ...s, [item.accountId]: v === true }))} disabled={!!closed} className="mt-1" />
                <div className="min-w-0 flex-1"><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><span className="flex items-center gap-2 font-bold"><Landmark className="h-4 w-4 text-primary" />{item.accountName}</span><Money value={item.amount} className="text-lg font-bold" /></div><ul className="mt-3 space-y-1 text-sm text-muted-foreground">{item.items.map((part) => <li key={part.name} className="flex justify-between gap-3"><span>{part.name}</span><span className="tabular-nums">{formatEuro(part.amount)}</span></li>)}</ul><span className="mt-3 block text-xs font-medium text-muted-foreground">Vink aan zodra deze overschrijving op je bank staat.</span></div>
              </label>
            </Card>) : <EmptyState title="Nog niets te verdelen" text="Voeg inkomsten of een maandbudget aan een potje toe." />}
          </div>
        </section>

        <section>
          <StepHeading number={3} title="Bevestig de verdeling in Potjes" />
          <Card>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm text-muted-foreground">De app vult alle actieve potjes aan en boekt {formatEuro(t.perPerson)} naar elke persoonlijke spaarrekening. Dit kan niet opnieuw voor dezelfde maand.</p>{!allChecked && !closed && plan.length > 0 && <p className="mt-2 text-sm font-medium text-warning">Vink eerst alle bankoverschrijvingen hierboven aan.</p>}</div><Button size="lg" disabled={busy || !!closed || !allChecked} onClick={confirm}><Check />{busy ? "Verdelen…" : closed ? "Maand afgesloten" : "Verdeling bevestigen"}</Button></div>
          </Card>
        </section>
      </div>
    </>
  );
}

function StepHeading({ number, title }: { number: number; title: string }) {
  return <div className="mb-3 flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{number}</span><h2 className="text-lg font-bold">{title}</h2></div>;
}
