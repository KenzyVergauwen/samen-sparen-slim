import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, type Account, type Pot } from "@/hooks/use-household";
import { accountBalance, activePots, formatEuro, parseEuro } from "@/lib/budget";
import { AmountInput } from "@/components/app/actions";
import { POT_COLOR_LABELS } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["household"] });
}

export function AccountDialog({ open, account, onOpenChange }: { open: boolean; account: Account | null; onOpenChange: (open: boolean) => void }) {
  const { household } = useHousehold();
  const refresh = useRefresh();
  const [name, setName] = useState("");
  const [owner, setOwner] = useState("0");
  const [goal, setGoal] = useState("10000");
  const [start, setStart] = useState("0");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(account?.name ?? ""); setOwner(String(account?.owner_partner ?? 0)); setGoal(String(account?.goal_target ?? 10000).replace(".", ",")); setStart(String(account?.unassigned ?? 0).replace(".", ",")); } }, [open, account]);

  async function save() {
    const goalValue = parseEuro(goal);
    const startValue = parseEuro(start);
    if (!name.trim()) { toast.error("Geef de rekening een naam"); return; }
    if (!(goalValue >= 0) || (!account && !(startValue >= 0))) { toast.error("Vul geldige bedragen van nul of meer in"); return; }
    if (!household) return;
    setBusy(true);
    const values = { name: name.trim(), owner_partner: owner === "0" ? null : Number(owner), goal_target: goalValue };
    const result = account
      ? await supabase.from("accounts").update(values).eq("id", account.id)
      : await supabase.from("accounts").insert({ ...values, household_id: household.id, unassigned: startValue });
    setBusy(false);
    if (result.error) { toast.error(errMsg(result.error)); return; }
    toast.success(account ? "Rekening bijgewerkt" : "Rekening toegevoegd");
    onOpenChange(false);
    void refresh();
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>{account ? "Rekening bewerken" : "Rekening toevoegen"}</DialogTitle><DialogDescription>Koppel een gewone gezamenlijke rekening of een persoonlijke spaarrekening.</DialogDescription></DialogHeader><div className="space-y-4">
    <div className="space-y-1.5"><Label htmlFor="account-name">Naam</Label><Input id="account-name" placeholder="bv. Gezamenlijke spaarrekening" value={name} onChange={(e) => setName(e.target.value)} /></div>
    <div className="space-y-1.5"><Label htmlFor="account-owner">Type rekening</Label><Select value={owner} onValueChange={setOwner}><SelectTrigger id="account-owner"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="0">Gezamenlijk</SelectItem><SelectItem value="1">Persoonlijk — {household?.partner1_name}</SelectItem><SelectItem value="2">Persoonlijk — {household?.partner2_name}</SelectItem></SelectContent></Select></div>
    <div className="space-y-1.5"><Label htmlFor="account-goal">Persoonlijk spaardoel</Label><AmountInput id="account-goal" value={goal} onChange={setGoal} /></div>
    {!account && <div className="space-y-1.5"><Label htmlFor="account-start">Huidig banksaldo</Label><AmountInput id="account-start" value={start} onChange={setStart} /><p className="text-xs text-muted-foreground">Dit startsaldo komt in “Nog niet toegewezen” terecht.</p></div>}
  </div><DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Annuleren</Button><Button disabled={busy} onClick={save}>{busy ? "Opslaan…" : "Rekening opslaan"}</Button></DialogFooter></DialogContent></Dialog>;
}

export function BalanceDialog({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const { pots } = useHousehold();
  const refresh = useRefresh();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const current = account ? accountBalance(account, pots) : 0;
  const next = parseEuro(value);
  useEffect(() => { if (account) setValue(String(current).replace(".", ",")); }, [account, current]);
  async function save() {
    if (!account || !(next >= 0)) { toast.error("Vul een geldig banksaldo van nul of meer in"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("set_account_balance", { _account: account.id, _balance: next });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Banksaldo bijgewerkt; het verschil staat in niet-toegewezen saldo");
    onClose();
    void refresh();
  }
  return <Dialog open={!!account} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Banksaldo synchroniseren</DialogTitle><DialogDescription>Vul het saldo in dat je bank vandaag toont voor {account?.name}. De potjes blijven ongewijzigd; alleen de buffer wordt gecorrigeerd.</DialogDescription></DialogHeader><div className="space-y-4">
    <div className="rounded-xl bg-muted p-3 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">Saldo volgens Potjes</span><strong>{formatEuro(current)}</strong></div>{Number.isFinite(next) && <div className="mt-2 flex justify-between"><span className="text-muted-foreground">Verschil naar buffer</span><strong>{formatEuro(next - current)}</strong></div>}</div>
    <div className="space-y-1.5"><Label htmlFor="actual-balance">Werkelijk banksaldo</Label><AmountInput id="actual-balance" value={value} onChange={setValue} autoFocus /></div>
  </div><DialogFooter><Button variant="outline" onClick={onClose}>Annuleren</Button><Button disabled={busy} onClick={save}>{busy ? "Synchroniseren…" : "Saldo bijwerken"}</Button></DialogFooter></DialogContent></Dialog>;
}

export function PotDialog({ open, pot, accountId, onOpenChange }: { open: boolean; pot: Pot | null; accountId: string | null; onOpenChange: (open: boolean) => void }) {
  const { household, accounts } = useHousehold();
  const refresh = useRefresh();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("💰");
  const [color, setColor] = useState("emerald");
  const [account, setAccount] = useState("");
  const [temporary, setTemporary] = useState(false);
  const [budget, setBudget] = useState("0");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(pot?.name ?? ""); setIcon(pot?.icon ?? "💰"); setColor(pot?.color ?? "emerald"); setAccount(pot?.account_id ?? accountId ?? accounts[0]?.id ?? ""); setTemporary(pot?.is_temporary ?? false); setBudget(String(pot?.monthly_budget ?? 0).replace(".", ",")); setTarget(pot?.target_amount != null ? String(pot.target_amount).replace(".", ",") : ""); setDate(pot?.target_date ?? ""); } }, [open, pot, accountId, accounts]);

  async function save() {
    const budgetValue = parseEuro(budget);
    const targetValue = temporary ? parseEuro(target) : null;
    if (!name.trim() || !account) { toast.error("Vul een naam en rekening in"); return; }
    if (!(budgetValue >= 0)) { toast.error("Maandbudget moet nul of groter zijn"); return; }
    if (temporary && !(targetValue && targetValue > 0)) { toast.error("Geef het tijdelijke potje een streefbedrag groter dan nul"); return; }
    if (!household) return;
    setBusy(true);
    const values = { name: name.trim(), icon: icon.trim() || "💰", color, account_id: account, monthly_budget: budgetValue, is_temporary: temporary, target_amount: targetValue, target_date: temporary && date ? date : null };
    const result = pot ? await supabase.from("pots").update(values).eq("id", pot.id) : await supabase.from("pots").insert({ ...values, household_id: household.id, balance: 0 });
    setBusy(false);
    if (result.error) { toast.error(errMsg(result.error)); return; }
    toast.success(pot ? "Potje bijgewerkt" : "Potje aangemaakt");
    if (pot && pot.account_id !== account && pot.balance !== 0) toast.info(`Maak ${formatEuro(pot.balance)} ook echt over naar de nieuwe rekening`, { duration: 8000 });
    onOpenChange(false);
    void refresh();
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{pot ? "Potje bewerken" : "Nieuw potje"}</DialogTitle><DialogDescription>Kies een doorlopend bufferpotje of een tijdelijk spaardoel voor een eenmalige uitgave.</DialogDescription></DialogHeader><div className="space-y-4">
    <div className="grid grid-cols-2 gap-2"><Button type="button" variant={!temporary ? "default" : "outline"} onClick={() => setTemporary(false)}>Doorlopend potje</Button><Button type="button" variant={temporary ? "default" : "outline"} onClick={() => setTemporary(true)}>Tijdelijk doel</Button></div>
    <div className="grid grid-cols-[70px_minmax(0,1fr)] gap-3"><div className="space-y-1.5"><Label htmlFor="pot-icon">Icoon</Label><Input id="pot-icon" className="text-center text-xl" value={icon} onChange={(e) => setIcon(e.target.value)} /></div><div className="space-y-1.5"><Label htmlFor="pot-name">Naam</Label><Input id="pot-name" placeholder={temporary ? "bv. Vakantie Italië" : "bv. Boodschappen"} value={name} onChange={(e) => setName(e.target.value)} /></div></div>
    <div className="space-y-1.5"><Label htmlFor="pot-account">Rekening</Label><Select value={account} onValueChange={setAccount}><SelectTrigger id="pot-account"><SelectValue placeholder="Kies een rekening" /></SelectTrigger><SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select>{pot && pot.account_id !== account && pot.balance !== 0 && <p className="text-xs text-warning">Maak het potjessaldo ook echt over naar de gekozen bankrekening.</p>}</div>
    <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="pot-color">Kleur</Label><Select value={color} onValueChange={setColor}><SelectTrigger id="pot-color"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(POT_COLOR_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label htmlFor="pot-budget">Maandelijkse inleg</Label><AmountInput id="pot-budget" value={budget} onChange={setBudget} /></div></div>
    {temporary && <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-3"><div className="space-y-1.5"><Label htmlFor="pot-target">Streefbedrag</Label><AmountInput id="pot-target" value={target} onChange={setTarget} /></div><div className="space-y-1.5"><Label htmlFor="pot-date">Streefdatum (optioneel)</Label><Input id="pot-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div></div>}
  </div><DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Annuleren</Button><Button disabled={busy} onClick={save}>{busy ? "Opslaan…" : "Potje opslaan"}</Button></DialogFooter></DialogContent></Dialog>;
}

export function AssignDialog({ pot, onClose }: { pot: Pot | null; onClose: () => void }) {
  const { accounts } = useHousehold();
  const refresh = useRefresh();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const account = accounts.find((a) => a.id === pot?.account_id);
  useEffect(() => { if (pot) { setAmount(""); setDescription(""); } }, [pot]);
  async function save() {
    const value = parseEuro(amount);
    if (!pot || !account || !(value > 0)) { toast.error("Vul een geldig bedrag groter dan nul in"); return; }
    if (value > account.unassigned) { toast.error("Er staat onvoldoende niet-toegewezen saldo op deze rekening"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("assign_money", { _account: account.id, _pot: pot.id, _amount: value, _desc: description });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(`${formatEuro(value)} toegevoegd aan ${pot.name}`);
    onClose();
    void refresh();
  }
  return <Dialog open={!!pot} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Geld toevoegen aan {pot?.name}</DialogTitle><DialogDescription>Haal geld uit “Nog niet toegewezen” op {account?.name}. Beschikbaar: {formatEuro(account?.unassigned ?? 0)}.</DialogDescription></DialogHeader><div className="space-y-4"><div className="space-y-1.5"><Label htmlFor="assign-amount">Bedrag</Label><AmountInput id="assign-amount" value={amount} onChange={setAmount} autoFocus /></div><div className="space-y-1.5"><Label htmlFor="assign-desc">Omschrijving</Label><Input id="assign-desc" placeholder="Optioneel" value={description} onChange={(e) => setDescription(e.target.value)} /></div></div><DialogFooter><Button variant="outline" onClick={onClose}>Annuleren</Button><Button disabled={busy} onClick={save}>{busy ? "Toevoegen…" : "Geld toewijzen"}</Button></DialogFooter></DialogContent></Dialog>;
}

export function ArchiveDialog({ pot, onClose }: { pot: Pot | null; onClose: () => void }) {
  const { pots, accounts } = useHousehold();
  const refresh = useRefresh();
  const [destination, setDestination] = useState("buffer");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (pot) setDestination("buffer"); }, [pot]);
  const account = accounts.find((a) => a.id === pot?.account_id);
  const choices = activePots(pots).filter((p) => p.id !== pot?.id);
  async function archive() {
    if (!pot) return;
    setBusy(true);
    const result = destination === "buffer"
      ? await supabase.rpc("archive_pot_to_buffer", { _pot: pot.id })
      : await supabase.rpc("archive_pot", { _pot: pot.id, _to: destination });
    setBusy(false);
    if (result.error) { toast.error(errMsg(result.error)); return; }
    toast.success(`${pot.name} is gearchiveerd${pot.balance > 0 ? " en het restsaldo is verplaatst" : ""}`);
    onClose();
    void refresh();
  }
  return <Dialog open={!!pot} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>{pot?.name} archiveren?</DialogTitle><DialogDescription>Het potje verdwijnt uit je actieve budget, maar blijft zichtbaar in de transactiegeschiedenis.</DialogDescription></DialogHeader>{pot && pot.balance > 0 && <div className="space-y-1.5"><Label htmlFor="archive-destination">Waar moet {formatEuro(pot.balance)} heen?</Label><Select value={destination} onValueChange={setDestination}><SelectTrigger id="archive-destination"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="buffer">Niet-toegewezen saldo — {account?.name}</SelectItem>{choices.map((p) => <SelectItem key={p.id} value={p.id}>{p.icon} {p.name}</SelectItem>)}</SelectContent></Select></div>}{pot && pot.balance < 0 && <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning">Dit potje heeft een negatief saldo. Vul het eerst aan tot minstens nul.</p>}<DialogFooter><Button variant="outline" onClick={onClose}>Annuleren</Button><Button variant="destructive" disabled={busy || !pot || pot.balance < 0} onClick={archive}>{busy ? "Archiveren…" : "Potje archiveren"}</Button></DialogFooter></DialogContent></Dialog>;
}
