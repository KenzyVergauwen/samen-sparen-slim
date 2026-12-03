import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useHousehold } from "@/hooks/use-household";
import { accountBalance, formatEuro, sum, totals } from "@/lib/budget";
import { Card, EmptyState, GoalCard, Kpi, Money, PageHeader, PotIcon } from "@/components/app/ui";
import { DemoButton } from "@/components/app/DemoButton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/overzicht")({
  head: () => ({
    meta: [
      { title: "Overzicht — Potjes" },
      { name: "description", content: "Jullie spaargeld, inkomsten en potjes in één oogopslag." },
      { property: "og:title", content: "Overzicht — Potjes" },
      { property: "og:description", content: "Jullie spaargeld, inkomsten en potjes in één oogopslag." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Overzicht,
});

function Overzicht() {
  const { household, accounts, pots, incomes } = useHousehold();
  const t = totals(incomes, pots);
  const total = sum(accounts.map((a) => accountBalance(a, pots)));
  const [open, setOpen] = useState<Record<string, boolean>>({});

  if (!accounts.length) {
    return (
      <>
        <PageHeader title="Overzicht" subtitle={household?.name} />
        <EmptyState
          title="Nog geen rekeningen"
          text="Laad voorbeelddata om meteen te zien hoe alles werkt, of maak zelf je spaarrekeningen en potjes aan."
          action={<><DemoButton /><Button asChild variant="outline"><Link to="/rekeningen">Zelf beginnen</Link></Button></>}
        />
      </>
    );
  }

  const personal = [1, 2].map((n) => accounts.find((a) => a.owner_partner === n));

  return (
    <>
      <PageHeader title="Overzicht" subtitle={`${household?.name} · ${household?.partner1_name} & ${household?.partner2_name}`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi label="Totaal spaargeld" value={total} hint={`${accounts.length} rekeningen`} />
        <Kpi label="Maandelijkse inkomsten" value={t.income} hint={`${incomes.length} bronnen`} />
        <Kpi label="Totaal gebudgetteerd" value={t.budgeted} hint={`${pots.length} potjes`} />
        <Kpi label="Maandelijks spaaroverschot" value={t.surplus} hint={t.surplus >= 0 ? `${formatEuro(t.perPerson)} per persoon` : "Je budgetteert meer dan je verdient"} tone={t.surplus >= 0 ? "positive" : "negative"} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section>
          <h2 className="mb-3 text-lg font-bold">Spaarrekeningen</h2>
          <div className="space-y-3">
            {accounts.map((a) => {
              const list = pots.filter((p) => p.account_id === a.id);
              const bal = accountBalance(a, pots);
              const isOpen = open[a.id] ?? true;
              return (
                <Card key={a.id} className="p-0">
                  <button type="button" className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 p-5 text-left" onClick={() => setOpen((s) => ({ ...s, [a.id]: !isOpen }))} aria-expanded={isOpen}>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{a.name}</div>
                      <div className="text-xs text-muted-foreground">{a.owner_partner ? "Persoonlijke rekening" : `${list.length} potjes`}</div>
                    </div>
                    <div className="text-right"><div className="text-[11px] text-muted-foreground">Actueel saldo</div><Money value={bal} className="text-lg font-bold" /></div>
                    <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (list.length > 0 || a.unassigned !== 0) && (
                    <ul className="divide-y border-t">
                      {list.map((p) => (
                        <li key={p.id} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3", p.balance < 0 && "bg-warning-soft")}>
                          <PotIcon icon={p.icon} color={p.color} />
                          <div className="min-w-0"><div className="truncate text-sm font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{formatEuro(p.monthly_budget)} / maand</div></div>
                          <Money value={p.balance} className="text-sm font-semibold" />
                        </li>
                      ))}
                      {a.unassigned !== 0 && (
                        <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
                          <PotIcon icon={a.owner_partner ? "🎯" : "📥"} color="slate" />
                          <div className="min-w-0 text-sm font-medium text-muted-foreground">{a.owner_partner ? "Spaargeld" : "Nog niet toegewezen"}</div>
                          <Money value={a.unassigned} className="text-sm font-semibold" />
                        </li>
                      )}
                    </ul>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-bold">Persoonlijke spaardoelen</h2>
          <div className="space-y-3">
            {personal.map((acc, i) =>
              acc ? (
                <GoalCard key={acc.id} name={i === 0 ? household!.partner1_name : household!.partner2_name} accountName={acc.name} current={accountBalance(acc, pots)} goal={acc.goal_target} monthly={t.perPerson} />
              ) : (
                <EmptyState key={i} title={`Geen rekening voor ${i === 0 ? household?.partner1_name : household?.partner2_name}`} text="Koppel een persoonlijke spaarrekening om het spaardoel te volgen." action={<Button asChild size="sm" variant="outline"><Link to="/rekeningen">Rekening toevoegen</Link></Button>} />
              ),
            )}
          </div>
        </section>
      </div>
    </>
  );
}
