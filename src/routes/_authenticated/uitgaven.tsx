import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowLeftRight, Landmark, Pencil, Plus, Search, Trash2, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, type Tx } from "@/hooks/use-household";
import { activePots, formatEuro, parseEuro } from "@/lib/budget";
import { Card, EmptyState, Money, PageHeader } from "@/components/app/ui";
import { AmountInput, useActions } from "@/components/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

const KIND_LABELS: Record<string, string> = { expense: "Uitgave", move: "Verschuiving", assign: "Toewijzing", allocation: "Maandafsluiting", balance: "Saldocorrectie" };
const dateFormat = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const formatDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));

export const Route = createFileRoute("/_authenticated/uitgaven")({
  head: () => ({ meta: [
    { title: "Uitgaven & Verschuiven — Potjes" },
    { name: "description", content: "Doorzoek en beheer jullie volledige register van uitgaven, verschuivingen en toewijzingen." },
    { property: "og:title", content: "Uitgaven & Verschuiven — Potjes" },
    { property: "og:description", content: "Doorzoek en beheer jullie volledige register van uitgaven, verschuivingen en toewijzingen." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: TransactionsPage,
});

function TransactionsPage() {
  const { transactions, pots, members, userId } = useHousehold();
  const { openExpense } = useActions();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [pot, setPot] = useState("all");
  const [editing, setEditing] = useState<Tx | null>(null);
  const filtered = useMemo(() => transactions.filter((tx) => {
    const haystack = `${tx.label ?? ""} ${tx.description ?? ""}`.toLowerCase();
    return (!query || haystack.includes(query.toLowerCase())) && (kind === "all" || tx.kind === kind) && (pot === "all" || tx.pot_id === pot || tx.to_pot_id === pot);
  }), [transactions, query, kind, pot]);
  const expenseTotal = filtered.filter((tx) => tx.kind === "expense").reduce((total, tx) => total + tx.amount, 0);
  const memberName = (id: string | null) => id === userId ? "Jij" : members.find((m) => m.user_id === id)?.email ?? "Partner";

  return (
    <>
      <PageHeader title="Uitgaven & Verschuiven" subtitle="Eén gedeeld register voor alles wat jullie met de potjes doen." actions={<Button onClick={() => openExpense()}><Plus />Uitgave registreren</Button>} />
      <Card className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_190px_190px]">
          <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Label htmlFor="tx-search" className="sr-only">Zoeken</Label><Input id="tx-search" className="pl-9" placeholder="Zoek op omschrijving…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          <Select value={kind} onValueChange={setKind}><SelectTrigger aria-label="Filter op type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Alle types</SelectItem>{Object.entries(KIND_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
          <Select value={pot} onValueChange={setPot}><SelectTrigger aria-label="Filter op potje"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Alle potjes</SelectItem>{pots.map((p) => <SelectItem key={p.id} value={p.id}>{p.icon} {p.name}{p.archived_at ? " (gearchiveerd)" : ""}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{filtered.length} van {transactions.length} transacties</span><span>Uitgaven in selectie: <strong className="text-foreground">{formatEuro(expenseTotal)}</strong></span></div>
      </Card>

      {!filtered.length ? <EmptyState title="Geen transacties gevonden" text={transactions.length ? "Pas je zoekopdracht of filters aan." : "Registreer je eerste uitgave om het register te starten."} action={!transactions.length ? <Button onClick={() => openExpense()}><Plus />Eerste uitgave</Button> : null} /> : <>
        <Card className="hidden p-0 md:block">
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="px-5 py-3 font-medium">Datum</th><th className="px-3 py-3 font-medium">Type</th><th className="px-3 py-3 font-medium">Omschrijving</th><th className="px-3 py-3 font-medium">Door</th><th className="px-3 py-3 text-right font-medium">Bedrag</th><th className="px-5 py-3 text-right font-medium">Acties</th></tr></thead><tbody className="divide-y">{filtered.map((tx) => <tr key={tx.id} className="hover:bg-muted/40"><td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{formatDate(tx.tx_date)}</td><td className="px-3 py-4"><KindBadge kind={tx.kind} /></td><td className="max-w-md px-3 py-4"><div className="font-medium">{tx.label ?? KIND_LABELS[tx.kind]}</div>{tx.description && <div className="mt-0.5 truncate text-xs text-muted-foreground">{tx.description}</div>}</td><td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{memberName(tx.created_by)}</td><td className={cn("whitespace-nowrap px-3 py-4 text-right font-semibold tabular-nums", tx.kind === "expense" && "text-destructive")}>{tx.kind === "expense" ? "− " : tx.kind === "assign" || tx.kind === "allocation" ? "+ " : ""}{formatEuro(tx.amount)}</td><td className="whitespace-nowrap px-5 py-4 text-right"><RowActions tx={tx} onEdit={() => setEditing(tx)} /></td></tr>)}</tbody></table></div>
        </Card>
        <ul className="space-y-3 md:hidden">{filtered.map((tx) => <Card key={tx.id} className="p-4"><div className="flex items-start gap-3"><KindIcon kind={tx.kind} /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="font-medium">{tx.label ?? KIND_LABELS[tx.kind]}</div><div className="mt-1 text-xs text-muted-foreground">{formatDate(tx.tx_date)} · {memberName(tx.created_by)}</div></div><div className={cn("whitespace-nowrap font-bold tabular-nums", tx.kind === "expense" && "text-destructive")}>{tx.kind === "expense" ? "− " : ""}{formatEuro(tx.amount)}</div></div>{tx.description && <p className="mt-2 text-sm text-muted-foreground">{tx.description}</p>}<div className="mt-3 flex items-center justify-between"><KindBadge kind={tx.kind} /><RowActions tx={tx} onEdit={() => setEditing(tx)} /></div></div></div></Card>)}</ul>
      </>}
      <EditExpense tx={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function KindBadge({ kind }: { kind: string }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-medium", kind === "expense" ? "bg-destructive/10 text-destructive" : kind === "allocation" || kind === "assign" ? "bg-success-soft text-success" : "bg-muted text-muted-foreground")}>{KIND_LABELS[kind] ?? kind}</span>;
}

function KindIcon({ kind }: { kind: string }) {
  const Icon = kind === "expense" ? Wallet : kind === "move" ? ArrowLeftRight : kind === "balance" ? Landmark : ArrowDownLeft;
  return <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted"><Icon className="h-5 w-5" /></span>;
}

function RowActions({ tx, onEdit }: { tx: Tx; onEdit: () => void }) {
  const canDelete = tx.kind === "expense" || (tx.kind === "move" && tx.pot_id && tx.to_pot_id) || tx.kind === "assign";
  return <span className="inline-flex gap-1">{tx.kind === "expense" && <Button variant="ghost" size="icon" aria-label="Uitgave bewerken" onClick={onEdit}><Pencil /></Button>}{canDelete && <DeleteTransaction tx={tx} />}</span>;
}

function EditExpense({ tx, onClose }: { tx: Tx | null; onClose: () => void }) {
  const { pots } = useHousehold();
  const qc = useQueryClient();
  const [pot, setPot] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (tx) { setPot(tx.pot_id ?? ""); setAmount(String(tx.amount).replace(".", ",")); setDescription(tx.description ?? ""); setDate(tx.tx_date); } }, [tx]);
  async function save() {
    const value = parseEuro(amount);
    if (!tx || !pot || !(value > 0) || !date) { toast.error("Vul een potje, geldig bedrag en datum in"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("update_expense", { _tx: tx.id, _pot: pot, _amount: value, _desc: description, _date: date });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Uitgave bijgewerkt en potjessaldo gecorrigeerd");
    onClose();
    void qc.invalidateQueries({ queryKey: ["household"] });
  }
  return <Dialog open={!!tx} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Uitgave bewerken</DialogTitle><DialogDescription>Het oude en nieuwe potjessaldo worden automatisch gecorrigeerd.</DialogDescription></DialogHeader><div className="space-y-4">
    <div className="space-y-1.5"><Label htmlFor="edit-pot">Potje</Label><Select value={pot} onValueChange={setPot}><SelectTrigger id="edit-pot"><SelectValue /></SelectTrigger><SelectContent>{activePots(pots).map((p) => <SelectItem key={p.id} value={p.id}>{p.icon} {p.name}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-1.5"><Label htmlFor="edit-amount">Bedrag</Label><AmountInput id="edit-amount" value={amount} onChange={setAmount} /></div>
    <div className="space-y-1.5"><Label htmlFor="edit-description">Omschrijving</Label><Input id="edit-description" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
    <div className="space-y-1.5"><Label htmlFor="edit-date">Datum</Label><Input id="edit-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
  </div><DialogFooter><Button variant="outline" onClick={onClose}>Annuleren</Button><Button disabled={busy} onClick={save}>{busy ? "Opslaan…" : "Wijzigingen opslaan"}</Button></DialogFooter></DialogContent></Dialog>;
}

function DeleteTransaction({ tx }: { tx: Tx }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" aria-label="Transactie verwijderen"><Trash2 /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Transactie verwijderen?</AlertDialogTitle><AlertDialogDescription>“{tx.label}” van {formatEuro(tx.amount)} wordt verwijderd. De bijbehorende potjes- of buffersaldi worden automatisch hersteld.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Annuleren</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async () => { setBusy(true); const { error } = await supabase.rpc("delete_transaction", { _tx: tx.id }); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success("Transactie verwijderd en saldi hersteld"); void qc.invalidateQueries({ queryKey: ["household"] }); }}>Verwijderen en herstellen</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
