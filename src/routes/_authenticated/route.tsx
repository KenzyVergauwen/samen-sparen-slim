import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, CalendarCheck, Home, Landmark, LogOut, Plus, Settings, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, householdQuery, useHousehold, useHouseholdRealtime } from "@/hooks/use-household";
import { ActionsProvider, useActions } from "@/components/app/actions";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(householdQuery),
  component: Layout,
});

const NAV = [
  { to: "/overzicht", label: "Overzicht", icon: Home },
  { to: "/budget", label: "Inkomsten & Budget", short: "Budget", icon: Wallet },
  { to: "/maandafsluiting", label: "Maandafsluiting", short: "Verdelen", icon: CalendarCheck },
  { to: "/uitgaven", label: "Uitgaven & Verschuiven", short: "Uitgaven", icon: ArrowLeftRight },
  { to: "/rekeningen", label: "Rekeningen & Potjes", short: "Potjes", icon: Landmark },
] as const;

function Layout() {
  const data = useHousehold();
  useHouseholdRealtime(data.household?.id);
  if (!data.household) return <Onboarding />;
  return (
    <ActionsProvider>
      <Shell />
    </ActionsProvider>
  );
}

function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Je bent uitgelogd");
    void navigate({ to: "/auth", replace: true });
  };
}

function Shell() {
  const { household } = useHousehold();
  const { openExpense, openMove } = useActions();
  const signOut = useSignOut();
  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-0">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 lg:px-8">
          <Link to="/overzicht"><Logo /></Link>
          <span className="hidden truncate text-sm text-muted-foreground md:inline">{household?.name}</span>
          <nav className="ml-4 hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground" activeProps={{ className: "bg-accent !text-accent-foreground" }}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => openMove()}><ArrowLeftRight />Geld verschuiven</Button>
            <Button size="sm" className="hidden sm:inline-flex" onClick={() => openExpense()}><Plus />Uitgave registreren</Button>
            <Button asChild variant="ghost" size="icon" aria-label="Instellingen"><Link to="/instellingen"><Settings /></Link></Button>
            <Button variant="ghost" size="icon" aria-label="Uitloggen" onClick={signOut}><LogOut /></Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
      <button
        type="button"
        onClick={() => openExpense()}
        aria-label="Uitgave registreren"
        className="fixed bottom-20 right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg sm:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card lg:hidden">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground" activeProps={{ className: "!text-primary" }}>
            <n.icon className="h-5 w-5" />
            {"short" in n ? n.short : n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Onboarding() {
  const qc = useQueryClient();
  const signOut = useSignOut();
  const [name, setName] = useState("Ons huishouden");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("create_household", { _name: name, _p1: p1, _p2: p2 });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Huishouden aangemaakt!");
    void qc.invalidateQueries({ queryKey: ["household"] });
  }
  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) { toast.error("Vul een uitnodigingscode in"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("join_household", { _code: code });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Je bent toegevoegd aan het huishouden!");
    void qc.invalidateQueries({ queryKey: ["household"] });
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between"><Logo /><Button variant="ghost" size="sm" onClick={signOut}><LogOut />Uitloggen</Button></div>
        <h1 className="mt-10 text-3xl font-extrabold">Welkom! Laten we beginnen.</h1>
        <p className="mt-2 text-muted-foreground">Maak een gedeeld huishouden aan, of sluit je aan bij dat van je partner met een uitnodigingscode.</p>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <form onSubmit={create} className="space-y-4 rounded-2xl border bg-card p-6 shadow-card">
            <h2 className="text-lg font-bold">Nieuw huishouden</h2>
            <div className="space-y-1.5"><Label htmlFor="hh-name">Naam huishouden</Label><Input id="hh-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="hh-p1">Naam partner 1</Label><Input id="hh-p1" placeholder="bv. Kenzy" value={p1} onChange={(e) => setP1(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="hh-p2">Naam partner 2</Label><Input id="hh-p2" placeholder="bv. Sam" value={p2} onChange={(e) => setP2(e.target.value)} /></div>
            </div>
            <Button type="submit" className="w-full" disabled={busy}>Huishouden aanmaken</Button>
          </form>
          <form onSubmit={join} className="space-y-4 rounded-2xl border bg-card p-6 shadow-card">
            <h2 className="text-lg font-bold">Aansluiten bij partner</h2>
            <p className="text-sm text-muted-foreground">Je partner vindt de code onder Instellingen.</p>
            <div className="space-y-1.5"><Label htmlFor="hh-code">Uitnodigingscode</Label><Input id="hh-code" placeholder="bv. A1B2C3" className="uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <Button type="submit" variant="secondary" className="w-full" disabled={busy}>Aansluiten</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
