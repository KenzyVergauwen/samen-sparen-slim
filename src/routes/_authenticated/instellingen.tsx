import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Mail, Save, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold } from "@/hooks/use-household";
import { Card, PageHeader } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/instellingen")({
  head: () => ({ meta: [
    { title: "Instellingen — Potjes" },
    { name: "description", content: "Beheer jullie huishouden, partnernamen en uitnodigingscode." },
    { property: "og:title", content: "Instellingen — Potjes" },
    { property: "og:description", content: "Beheer jullie huishouden, partnernamen en uitnodigingscode." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { household, members } = useHousehold();
  const qc = useQueryClient();
  const [name, setName] = useState(household?.name ?? "");
  const [partner1, setPartner1] = useState(household?.partner1_name ?? "");
  const [partner2, setPartner2] = useState(household?.partner2_name ?? "");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!household) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !partner1.trim() || !partner2.trim()) { toast.error("Vul alle namen in"); return; }
    setBusy(true);
    const { error } = await supabase.from("households").update({ name: name.trim(), partner1_name: partner1.trim(), partner2_name: partner2.trim() }).eq("id", household!.id);
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Huishouden bijgewerkt");
    void qc.invalidateQueries({ queryKey: ["household"] });
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(household!.invite_code);
      setCopied(true);
      toast.success("Uitnodigingscode gekopieerd");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Kopiëren is niet gelukt; selecteer de code handmatig");
    }
  }

  return (
    <>
      <PageHeader title="Instellingen" subtitle="Beheer jullie gedeelde huishouden en nodig je partner uit." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-bold">Huishouden</h2><p className="mt-1 text-sm text-muted-foreground">Deze namen zien jullie allebei in de app.</p>
          <form onSubmit={save} className="mt-5 space-y-4">
            <div className="space-y-1.5"><Label htmlFor="settings-name">Naam huishouden</Label><Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="settings-p1">Naam partner 1</Label><Input id="settings-p1" value={partner1} onChange={(e) => setPartner1(e.target.value)} /></div><div className="space-y-1.5"><Label htmlFor="settings-p2">Naam partner 2</Label><Input id="settings-p2" value={partner2} onChange={(e) => setPartner2(e.target.value)} /></div></div>
            <Button type="submit" disabled={busy}><Save />{busy ? "Opslaan…" : "Wijzigingen opslaan"}</Button>
          </form>
        </Card>
        <div className="space-y-6">
          <Card className="border-primary/20 bg-accent/30">
            <h2 className="text-lg font-bold">Partner uitnodigen</h2><p className="mt-1 text-sm text-muted-foreground">Je partner maakt een eigen account aan en kiest “Aansluiten bij partner” met deze code.</p>
            <div className="mt-5 flex items-center gap-2"><div className="flex-1 rounded-xl border bg-card px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.25em]">{household.invite_code}</div><Button variant="outline" size="icon" className="h-12 w-12" aria-label="Uitnodigingscode kopiëren" onClick={copyCode}>{copied ? <Check /> : <Copy />}</Button></div>
            <p className="mt-3 text-xs text-muted-foreground">Deel deze code alleen met je partner. Een huishouden heeft maximaal twee leden.</p>
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-lg font-bold"><Users />Leden</h2><ul className="mt-4 space-y-3">{members.map((member, index) => <li key={member.user_id} className="flex items-center gap-3 rounded-xl bg-muted p-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-card"><Mail className="h-4 w-4 text-muted-foreground" /></span><div className="min-w-0"><div className="truncate text-sm font-medium">{member.email ?? (index === 0 ? household.partner1_name : household.partner2_name)}</div><div className="text-xs text-muted-foreground">Lid sinds {new Intl.DateTimeFormat("nl-NL", { dateStyle: "long" }).format(new Date(member.joined_at))}</div></div></li>)}</ul>
            {members.length === 1 && <p className="mt-3 text-sm text-muted-foreground">Nog één plek vrij voor je partner.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
