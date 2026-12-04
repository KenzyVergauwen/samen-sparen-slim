import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, type Income, type Pot } from "@/hooks/use-household";
import { activePots, currentMonth, formatEuro, formatMonth, incomesForMonth, isMonthKey, parseEuro, shiftMonth, totals } from "@/lib/budget";
import { Card, EmptyState, Kpi, Money, PageHeader, PotIcon } from "@/components/app/ui";
import { MonthPicker } from "@/components/app/month-picker";
import { AmountInput } from "@/components/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/budget")({
  validateSearch: (search: Record<string, unknown>): { month?: string } => isMonthKey(search["month"]) ? { month: search["month"] } : {},
  head: () => ({ meta: [
    { title: "Inkomsten & Budget — Potjes" },
    { name: "description", content: "Beheer wisselende maandinkomsten en verdeel jullie budget over de potjes." },
    { property: "og:title", content: "Inkomsten & Budget — Potjes" },
    { property: "og:description", content: "Beheer wisselende maandinkomsten en verdeel jullie budget over de potjes." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: BudgetPage,
});

function BudgetPage() {
  const search = Route.useSearch();
  const [month, setMonth] = useState(search.month ?? currentMonth());
  const { household, incomes, pots, accounts } = useHousehold();
  const [dialog, setDialog] = useState<{ open: boolean; income: Income | null }>({ open: false, income: null });
  const monthIncomes = incomesForMonth(incomes, month);
  const previousIncomes = incomesForMonth(incomes, shiftMonth(month, -1));
  const active = activePots(pots);
  const t = totals(monthIncomes, active);

  return (
    <>
      <PageHeader title="Inkomsten & Budget" subtitle="Elke maand kan anders zijn. Pas inkomsten aan zonder eerdere maanden te wijzigen." actions={<Button onClick={() => setDialog({ open: true, income: null })}><Plus />Inkomen toevoegen</Button>} />
      <div className="mb-6"><MonthPicker month={month} onChange={setMonth} /></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Inkomsten" value={t.income} hint={formatMonth(month)} />
        <Kpi label="Gebudgetteerd" value={t.budgeted} hint={`${active.length} actieve potjes`} />
        <Kpi label="Vrij spaaroverschot" value={t.surplus} tone={t.surplus >= 0 ? "positive" : "negative"} hint={t.surplus < 0 ? "Verlaag je maandbudgetten" : "Beschikbaar voor spaardoelen"} />
        <Kpi label="Per partner (50/50)" value={t.perPerson} hint={`${household?.partner1_name} en ${household?.partner2_name}`} />
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Inkomsten in {formatMonth(month)}</h2>
            {!monthIncomes.length && previousIncomes.length > 0 && <CopyIncomeButton month={month} rows={previousIncomes} />}
          </div>
          <Card className="p-0">
            {monthIncomes.length ? (
              <ul className="divide-y">
                {monthIncomes.map((income) => (
                  <li key={income.id} className="flex items-center gap-3 p-4">
                    <div className="min-w-0 flex-1"><div className="truncate font-medium">{income.name}</div><div className="text-xs text-muted-foreground">Netto maandinkomen</div></div>
                    <Money value={income.amount} className="font-bold" />
                    <Button variant="ghost" size="icon" aria-label={`${income.name} bewerken`} onClick={() => setDialog({ open: true, income })}><Pencil /></Button>
                    <DeleteIncome income={income} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Nog geen inkomsten deze maand" text={previousIncomes.length ? "Kopieer vorige maand als startpunt en pas daarna alleen de verschillen aan." : "Voeg jullie netto inkomsten toe voor deze maand."} action={<Button size="sm" onClick={() => setDialog({ open: true, income: null })}><Plus />Inkomen toevoegen</Button>} />
            )}
          </Card>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-bold">Maandbudget per potje</h2>
          <Card className="p-0">
            {active.length ? <ul className="divide-y">{active.map((pot) => <BudgetRow key={pot.id} pot={pot} accountName={accounts.find((a) => a.id === pot.account_id)?.name ?? ""} />)}</ul> : <EmptyState title="Nog geen actieve potjes" text="Maak eerst een potje aan bij Rekeningen & Potjes." action={<Button asChild size="sm"><Link to="/rekeningen">Potje aanmaken</Link></Button>} />}
          </Card>
        </section>
      </div>

      <Card className="mt-6 border-primary/20 bg-accent/40">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold">Klaar om {formatMonth(month)} te verdelen?</h2><p className="mt-1 text-sm text-muted-foreground">Controleer het overstortingsplan en sluit de maand daarna éénmalig af.</p></div>
          <Button asChild><Link to="/maandafsluiting" search={{ month }}>Naar maandafsluiting</Link></Button>
        </div>
      </Card>
      <IncomeDialog month={month} open={dialog.open} income={dialog.income} onOpenChange={(open) => setDialog((s) => ({ ...s, open }))} />
    </>
  );
}

function IncomeDialog({ month, open, income, onOpenChange }: { month: string; open: boolean; income: Income | null; onOpenChange: (open: boolean) => void }) {
  const { household } = useHousehold();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(income?.name ?? ""); setAmount(income ? String(income.amount).replace(".", ",") : ""); } }, [open, income]);

  async function save() {
    const value = parseEuro(amount);
    if (!name.trim()) { toast.error("Geef het inkomen een naam"); return; }
    if (!(value >= 0)) { toast.error("Vul een geldig bedrag van nul of meer in"); return; }
    if (!household) return;
    setBusy(true);
    const result = income
      ? await supabase.from("incomes").update({ name: name.trim(), amount: value }).eq("id", income.id)
      : await supabase.from("incomes").insert({ household_id: household.id, name: name.trim(), amount: value, month });
    setBusy(false);
    if (result.error) { toast.error(errMsg(result.error)); return; }
    toast.success(income ? "Inkomen bijgewerkt" : "Inkomen toegevoegd");
    onOpenChange(false);
    void qc.invalidateQueries({ queryKey: ["household"] });
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
    <DialogHeader><DialogTitle>{income ? "Inkomen bewerken" : "Inkomen toevoegen"}</DialogTitle><DialogDescription>Dit bedrag geldt alleen voor {formatMonth(month)}.</DialogDescription></DialogHeader>
    <div className="space-y-4"><div className="space-y-1.5"><Label htmlFor="income-name">Naam</Label><Input id="income-name" placeholder="bv. Loon Kenzy" value={name} onChange={(e) => setName(e.target.value)} /></div><div className="space-y-1.5"><Label htmlFor="income-amount">Netto bedrag</Label><AmountInput id="income-amount" value={amount} onChange={setAmount} autoFocus /></div></div>
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Annuleren</Button><Button onClick={save} disabled={busy}>{busy ? "Opslaan…" : "Opslaan"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

function CopyIncomeButton({ month, rows }: { month: string; rows: Income[] }) {
  const { household } = useHousehold();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return <Button variant="outline" size="sm" disabled={busy} onClick={async () => {
    if (!household) return;
    setBusy(true);
    const { error } = await supabase.from("incomes").insert(rows.map((r) => ({ household_id: household.id, name: r.name, amount: r.amount, month })));
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Inkomsten van vorige maand gekopieerd");
    void qc.invalidateQueries({ queryKey: ["household"] });
  }}><Copy />Kopieer vorige maand</Button>;
}

function DeleteIncome({ income }: { income: Income }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" aria-label={`${income.name} verwijderen`}><Trash2 /></Button></AlertDialogTrigger><AlertDialogContent>
    <AlertDialogHeader><AlertDialogTitle>Inkomen verwijderen?</AlertDialogTitle><AlertDialogDescription>“{income.name}” wordt alleen uit deze maand verwijderd. Andere maanden blijven ongewijzigd.</AlertDialogDescription></AlertDialogHeader>
    <AlertDialogFooter><AlertDialogCancel>Annuleren</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async () => { setBusy(true); const { error } = await supabase.from("incomes").delete().eq("id", income.id); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success("Inkomen verwijderd"); void qc.invalidateQueries({ queryKey: ["household"] }); }}>Verwijderen</AlertDialogAction></AlertDialogFooter>
  </AlertDialogContent></AlertDialog>;
}

function BudgetRow({ pot, accountName }: { pot: Pot; accountName: string }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(pot.monthly_budget).replace(".", ","));
  const [busy, setBusy] = useState(false);
  useEffect(() => setValue(String(pot.monthly_budget).replace(".", ",")), [pot.monthly_budget]);
  async function save() {
    const amount = parseEuro(value);
    if (!(amount >= 0)) { toast.error("Vul een geldig maandbudget van nul of meer in"); return; }
    setBusy(true);
    const { error } = await supabase.from("pots").update({ monthly_budget: amount }).eq("id", pot.id);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`Maandbudget voor ${pot.name} bijgewerkt`);
    void qc.invalidateQueries({ queryKey: ["household"] });
  }
  return <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[auto_minmax(0,1fr)_150px_auto] sm:items-center">
    <PotIcon icon={pot.icon} color={pot.color} />
    <div className="min-w-0"><div className="truncate font-medium">{pot.name}</div><div className="truncate text-xs text-muted-foreground">{accountName} · nu {formatEuro(pot.balance)}</div></div>
    <div className="col-start-2 sm:col-start-auto"><Label htmlFor={`budget-${pot.id}`} className="sr-only">Maandbudget {pot.name}</Label><AmountInput id={`budget-${pot.id}`} value={value} onChange={setValue} /></div>
    <Button variant="outline" size="sm" className="col-start-2 sm:col-start-auto" disabled={busy} onClick={save}>Opslaan</Button>
  </li>;
}
