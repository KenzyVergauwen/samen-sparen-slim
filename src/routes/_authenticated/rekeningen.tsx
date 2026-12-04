import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowLeftRight, Landmark, Pencil, Plus, RefreshCw, Receipt, RotateCcw, Trash2, WalletCards } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold, type Account, type Pot } from "@/hooks/use-household";
import { accountBalance, activePots, formatEuro, formatMonth } from "@/lib/budget";
import { Card, EmptyState, Money, PageHeader, PotIcon } from "@/components/app/ui";
import { useActions } from "@/components/app/actions";
import { AccountDialog, ArchiveDialog, AssignDialog, BalanceDialog, PotDialog } from "@/components/app/management-dialogs";
import { DemoButton } from "@/components/app/DemoButton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/rekeningen")({
  head: () => ({ meta: [
    { title: "Rekeningen & Potjes — Potjes" },
    { name: "description", content: "Beheer bankrekeningen, buffers, doorlopende potjes en tijdelijke spaardoelen." },
    { property: "og:title", content: "Rekeningen & Potjes — Potjes" },
    { property: "og:description", content: "Beheer bankrekeningen, buffers, doorlopende potjes en tijdelijke spaardoelen." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AccountsPage,
});

function AccountsPage() {
  const { accounts, pots } = useHousehold();
  const { openExpense, openMove } = useActions();
  const active = activePots(pots);
  const archived = pots.filter((p) => p.archived_at);
  const [accountDialog, setAccountDialog] = useState<{ open: boolean; account: Account | null }>({ open: false, account: null });
  const [potDialog, setPotDialog] = useState<{ open: boolean; pot: Pot | null; accountId: string | null }>({ open: false, pot: null, accountId: null });
  const [balanceAccount, setBalanceAccount] = useState<Account | null>(null);
  const [assignPot, setAssignPot] = useState<Pot | null>(null);
  const [archivePot, setArchivePot] = useState<Pot | null>(null);

  return (
    <>
      <PageHeader title="Rekeningen & Potjes" subtitle="Werkelijk banksaldo = niet-toegewezen buffer + alle potjes op die rekening." actions={<Button onClick={() => setAccountDialog({ open: true, account: null })}><Plus />Rekening toevoegen</Button>} />
      {!accounts.length ? <EmptyState title="Begin met je eerste rekening" text="Maak zelf een rekening aan of laad voorbeelddata om alle mogelijkheden te verkennen." action={<><Button onClick={() => setAccountDialog({ open: true, account: null })}><Plus />Rekening toevoegen</Button><DemoButton /></>} /> : <div className="space-y-6">
        {accounts.map((account) => {
          const list = active.filter((p) => p.account_id === account.id);
          return <Card key={account.id} className="p-0">
            <div className="border-b p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Landmark /></span><div className="min-w-0"><h2 className="truncate text-lg font-bold">{account.name}</h2><p className="text-xs text-muted-foreground">{account.owner_partner ? `Persoonlijke rekening · doel ${formatEuro(account.goal_target)}` : "Gezamenlijke rekening"}</p></div></div>
                <div className="flex items-center justify-between gap-4 sm:justify-end"><div className="text-right"><div className="text-xs text-muted-foreground">Actueel banksaldo</div><Money value={accountBalance(account, pots)} className="text-xl font-bold" /></div><div className="flex gap-1"><Button variant="ghost" size="icon" title="Rekening bewerken" aria-label="Rekening bewerken" onClick={() => setAccountDialog({ open: true, account })}><Pencil /></Button><DeleteAccount account={account} potCount={pots.filter((p) => p.account_id === account.id).length} /></div></div>
              </div>
              <div className="mt-4 flex flex-col gap-3 rounded-xl bg-muted p-3 sm:flex-row sm:items-center sm:justify-between"><div><span className="text-xs text-muted-foreground">Nog niet toegewezen</span><Money value={account.unassigned} className="ml-3 font-bold" /></div><Button variant="outline" size="sm" onClick={() => setBalanceAccount(account)}><RefreshCw />Banksaldo synchroniseren</Button></div>
            </div>
            {list.length ? <ul className="divide-y">{list.map((pot) => <PotRow key={pot.id} pot={pot} onAssign={() => setAssignPot(pot)} onExpense={() => openExpense(pot.id)} onMove={() => openMove(pot.id)} onEdit={() => setPotDialog({ open: true, pot, accountId: account.id })} onArchive={() => setArchivePot(pot)} />)}</ul> : <div className="p-5 text-sm text-muted-foreground">Nog geen actieve potjes op deze rekening.</div>}
            <div className="border-t p-4"><Button variant="outline" size="sm" onClick={() => setPotDialog({ open: true, pot: null, accountId: account.id })}><Plus />Potje toevoegen</Button></div>
          </Card>;
        })}
      </div>}

      {archived.length > 0 && <section className="mt-8"><h2 className="mb-3 text-lg font-bold">Gearchiveerde potjes</h2><Card className="p-0"><ul className="divide-y">{archived.map((pot) => <ArchivedPot key={pot.id} pot={pot} accountName={accounts.find((a) => a.id === pot.account_id)?.name ?? ""} />)}</ul></Card></section>}
      <AccountDialog open={accountDialog.open} account={accountDialog.account} onOpenChange={(open) => setAccountDialog((s) => ({ ...s, open }))} />
      <PotDialog open={potDialog.open} pot={potDialog.pot} accountId={potDialog.accountId} onOpenChange={(open) => setPotDialog((s) => ({ ...s, open }))} />
      <BalanceDialog account={balanceAccount} onClose={() => setBalanceAccount(null)} />
      <AssignDialog pot={assignPot} onClose={() => setAssignPot(null)} />
      <ArchiveDialog pot={archivePot} onClose={() => setArchivePot(null)} />
    </>
  );
}

function PotRow({ pot, onAssign, onExpense, onMove, onEdit, onArchive }: { pot: Pot; onAssign: () => void; onExpense: () => void; onMove: () => void; onEdit: () => void; onArchive: () => void }) {
  const pct = pot.is_temporary && pot.target_amount ? Math.min(100, Math.max(0, (pot.balance / pot.target_amount) * 100)) : null;
  return <li className={cn("p-4", pot.balance < 0 && "bg-warning-soft")}><div className="flex flex-col gap-3 sm:flex-row sm:items-center"><PotIcon icon={pot.icon} color={pot.color} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{pot.name}</span>{pot.is_temporary && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">Tijdelijk doel</span>}</div><div className="mt-1 text-xs text-muted-foreground">{pot.is_temporary && pot.target_amount ? `Doel ${formatEuro(pot.target_amount)}${pot.target_date ? ` · ${formatMonth(pot.target_date)}` : ""}` : `${formatEuro(pot.monthly_budget)} per maand`}</div></div><div className="flex items-center justify-between gap-3"><Money value={pot.balance} className="text-lg font-bold" /><div className="flex flex-wrap gap-1"><Button variant="outline" size="sm" onClick={onAssign}><Plus />Toevoegen</Button><Button variant="ghost" size="icon" title="Uitgave registreren" aria-label={`Uitgave op ${pot.name}`} onClick={onExpense}><Receipt /></Button><Button variant="ghost" size="icon" title="Geld verschuiven" aria-label={`Geld verschuiven van ${pot.name}`} onClick={onMove}><ArrowLeftRight /></Button><Button variant="ghost" size="icon" title="Potje bewerken" aria-label={`${pot.name} bewerken`} onClick={onEdit}><Pencil /></Button><Button variant="ghost" size="icon" title="Potje archiveren" aria-label={`${pot.name} archiveren`} onClick={onArchive}><Archive /></Button></div></div></div>{pct !== null && <div className="mt-3 flex items-center gap-3"><Progress value={pct} className="h-2" /><span className="w-10 text-right text-xs font-semibold text-muted-foreground">{Math.round(pct)}%</span></div>}</li>;
}

function ArchivedPot({ pot, accountName }: { pot: Pot; accountName: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return <li className="flex items-center gap-3 p-4"><PotIcon icon={pot.icon} color={pot.color} /><div className="min-w-0 flex-1"><div className="truncate font-medium">{pot.name}</div><div className="text-xs text-muted-foreground">{accountName} · transactiegeschiedenis blijft bewaard</div></div><Button variant="outline" size="sm" disabled={busy} onClick={async () => { setBusy(true); const { error } = await supabase.from("pots").update({ archived_at: null }).eq("id", pot.id); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success(`${pot.name} is opnieuw actief`); void qc.invalidateQueries({ queryKey: ["household"] }); }}><RotateCcw />Opnieuw activeren</Button></li>;
}

function DeleteAccount({ account, potCount }: { account: Account; potCount: number }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const allowed = potCount === 0 && account.unassigned === 0;
  return <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" title="Rekening verwijderen" aria-label="Rekening verwijderen"><Trash2 /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{account.name} verwijderen?</AlertDialogTitle><AlertDialogDescription>{allowed ? "Deze lege rekening wordt definitief verwijderd." : potCount > 0 ? "Deze rekening heeft nog actieve of gearchiveerde potjes. Verplaats of verwijder die eerst; archiveren bewaart bewust de geschiedenis." : "Zet het banksaldo eerst op nul via Banksaldo synchroniseren."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Annuleren</AlertDialogCancel><AlertDialogAction disabled={!allowed || busy} onClick={async () => { setBusy(true); const { error } = await supabase.rpc("delete_account", { _account: account.id }); setBusy(false); if (error) { toast.error(errMsg(error)); return; } toast.success("Rekening verwijderd"); void qc.invalidateQueries({ queryKey: ["household"] }); }}>Definitief verwijderen</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
