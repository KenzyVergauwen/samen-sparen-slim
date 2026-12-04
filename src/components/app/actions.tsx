import { createContext, useContext, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold } from "@/hooks/use-household";
import { activePots, formatEuro, parseEuro } from "@/lib/budget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

type Ctx = { openExpense: (potId?: string) => void; openMove: (fromId?: string) => void };
const ActionsCtx = createContext<Ctx>({ openExpense: () => {}, openMove: () => {} });
export const useActions = () => useContext(ActionsCtx);

export function AmountInput({ id, value, onChange, autoFocus }: { id: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">€</span>
      <Input id={id} inputMode="decimal" placeholder="0,00" className="pl-7 text-lg tabular-nums" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
    </div>
  );
}

function PotSelect({ id, value, onChange, exclude }: { id: string; value: string; onChange: (v: string) => void; exclude?: string }) {
  const { accounts, pots } = useHousehold();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}><SelectValue placeholder="Kies een potje" /></SelectTrigger>
      <SelectContent>
        {accounts.map((a) => {
          const list = activePots(pots).filter((p) => p.account_id === a.id && p.id !== exclude);
          if (!list.length) return null;
          return (
            <SelectGroup key={a.id}>
              <SelectLabel>{a.name}</SelectLabel>
              {list.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.icon} {p.name} · {formatEuro(p.balance)}</SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function ActionsProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { pots, accounts } = useHousehold();
  const [exp, setExp] = useState<{ open: boolean; pot: string; amount: string; desc: string; date: string }>({ open: false, pot: "", amount: "", desc: "", date: today() });
  const [mv, setMv] = useState<{ open: boolean; from: string; to: string; amount: string; desc: string }>({ open: false, from: "", to: "", amount: "", desc: "" });
  const [busy, setBusy] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: ["household"] });

  async function saveExpense() {
    const amount = parseEuro(exp.amount);
    if (!exp.pot) { toast.error("Kies een potje"); return; }
    if (!(amount > 0)) { toast.error("Vul een geldig bedrag groter dan € 0 in"); return; }
    if (!exp.date) { toast.error("Kies een datum"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("record_expense", { _pot: exp.pot, _amount: amount, _desc: exp.desc, _date: exp.date });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    const pot = pots.find((p) => p.id === exp.pot);
    toast.success(`Uitgave van ${formatEuro(amount)} geregistreerd${pot ? ` op ${pot.name}` : ""}`);
    if (pot && pot.balance - amount < 0) toast.warning(`Let op: ${pot.name} staat nu negatief`);
    setExp((s) => ({ ...s, open: false }));
    void refresh();
  }

  const from = pots.find((p) => p.id === mv.from);
  const to = pots.find((p) => p.id === mv.to);
  const mvAmount = parseEuro(mv.amount);
  const crossAccount = from && to && from.account_id !== to.account_id;
  const accName = (id?: string) => accounts.find((a) => a.id === id)?.name ?? "";

  async function saveMove() {
    if (!mv.from || !mv.to) { toast.error("Kies beide potjes"); return; }
    if (!(mvAmount > 0)) { toast.error("Vul een geldig bedrag groter dan € 0 in"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("move_money", { _from: mv.from, _to: mv.to, _amount: mvAmount, _desc: mv.desc });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`${formatEuro(mvAmount)} verschoven van ${from?.name} naar ${to?.name}`);
    if (crossAccount) toast.info(`Vergeet niet: maak ${formatEuro(mvAmount)} over van ${accName(from?.account_id)} naar ${accName(to?.account_id)}`, { duration: 8000 });
    setMv((s) => ({ ...s, open: false }));
    void refresh();
  }

  return (
    <ActionsCtx.Provider
      value={{
        openExpense: (potId) => setExp({ open: true, pot: potId ?? "", amount: "", desc: "", date: today() }),
        openMove: (fromId) => setMv({ open: true, from: fromId ?? "", to: "", amount: "", desc: "" }),
      }}
    >
      {children}
      <Dialog open={exp.open} onOpenChange={(o) => setExp((s) => ({ ...s, open: o }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Uitgave registreren</DialogTitle>
            <DialogDescription>Het bedrag gaat van het potje én de gekoppelde spaarrekening af.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="exp-pot">Potje</Label><PotSelect id="exp-pot" value={exp.pot} onChange={(v) => setExp((s) => ({ ...s, pot: v }))} /></div>
            <div className="space-y-1.5"><Label htmlFor="exp-amount">Bedrag</Label><AmountInput id="exp-amount" value={exp.amount} onChange={(v) => setExp((s) => ({ ...s, amount: v }))} autoFocus /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="exp-desc">Omschrijving</Label><Input id="exp-desc" placeholder="bv. supermarkt" value={exp.desc} onChange={(e) => setExp((s) => ({ ...s, desc: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label htmlFor="exp-date">Datum</Label><Input id="exp-date" type="date" value={exp.date} onChange={(e) => setExp((s) => ({ ...s, date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExp((s) => ({ ...s, open: false }))}>Annuleren</Button>
            <Button onClick={saveExpense} disabled={busy}>{busy ? "Opslaan…" : "Uitgave opslaan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mv.open} onOpenChange={(o) => setMv((s) => ({ ...s, open: o }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Geld verschuiven</DialogTitle>
            <DialogDescription>Verplaats geld van het ene actieve potje naar het andere.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="mv-from">Van potje</Label><PotSelect id="mv-from" value={mv.from} onChange={(v) => setMv((s) => ({ ...s, from: v }))} exclude={mv.to} /></div>
            <div className="space-y-1.5"><Label htmlFor="mv-to">Naar potje</Label><PotSelect id="mv-to" value={mv.to} onChange={(v) => setMv((s) => ({ ...s, to: v }))} exclude={mv.from} /></div>
            <div className="space-y-1.5"><Label htmlFor="mv-amount">Bedrag</Label><AmountInput id="mv-amount" value={mv.amount} onChange={(v) => setMv((s) => ({ ...s, amount: v }))} /></div>
            <div className="space-y-1.5"><Label htmlFor="mv-desc">Omschrijving</Label><Input id="mv-desc" placeholder="Optioneel" value={mv.desc} onChange={(e) => setMv((s) => ({ ...s, desc: e.target.value }))} /></div>
            {from && to && (
              crossAccount ? (
                <div className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
                  <strong>Let op:</strong> maak ook {mvAmount > 0 ? formatEuro(mvAmount) : "dit bedrag"} over van <strong>{accName(from.account_id)}</strong> naar <strong>{accName(to.account_id)}</strong>.
                </div>
              ) : (
                <div className="rounded-lg bg-success-soft p-3 text-sm">Beide potjes staan op dezelfde rekening — je hoeft niets over te schrijven.</div>
              )
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMv((s) => ({ ...s, open: false }))}>Annuleren</Button>
            <Button onClick={saveMove} disabled={busy}>{busy ? "Verschuiven…" : "Verschuiven"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ActionsCtx.Provider>
  );
}
