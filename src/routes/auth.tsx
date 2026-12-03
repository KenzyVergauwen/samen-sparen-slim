import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Logo } from "@/components/app/Logo";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Inloggen — Potjes" },
      { name: "description", content: "Log in of maak een account aan om samen te budgetteren." },
      { property: "og:title", content: "Inloggen — Potjes" },
      { property: "og:description", content: "Log in of maak een account aan om samen te budgetteren." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleG() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) void navigate({ to: "/overzicht", replace: true });
    });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welkom terug!");
        void navigate({ to: "/overzicht", replace: true });
      } else {
        if (password.length < 6) throw new Error("Wachtwoord moet minstens 6 tekens hebben");
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setSent(true);
        toast.success("Account aangemaakt. Bevestig je e-mailadres.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      toast.error(msg.includes("Invalid login") ? "E-mailadres of wachtwoord klopt niet" : msg || "Er ging iets mis");
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    const res = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (res.error) {
      toast.error("Inloggen is niet gelukt");
      return;
    }
    if (res.redirected) return;
    void navigate({ to: "/overzicht", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="rounded-2xl border bg-card p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-bold">{mode === "login" ? "Inloggen" : "Account aanmaken"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Samen budgetteren, elk vanaf je eigen toestel.</p>
          {sent ? (
            <div className="mt-6 rounded-xl bg-success-soft p-4 text-sm">
              We hebben een bevestigingslink gestuurd naar <strong>{email}</strong>. Klik erop en log daarna in.
              <Button variant="link" className="px-0" onClick={() => { setSent(false); setMode("login"); }}>Terug naar inloggen</Button>
            </div>
          ) : (
            <>
              <Tabs value={mode} onValueChange={(v) => setMode(v as "login" | "register")} className="mt-6">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Inloggen</TabsTrigger>
                  <TabsTrigger value="register">Registreren</TabsTrigger>
                </TabsList>
              </Tabs>
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mailadres</Label>
                  <Input id="email" type="email" required autoComplete="email" placeholder="naam@voorbeeld.be" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Wachtwoord</Label>
                  <Input id="password" type="password" required minLength={6} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Minstens 6 tekens" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>{mode === "login" ? "Inloggen" : "Account aanmaken"}</Button>
              </form>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" />of<div className="h-px flex-1 bg-border" /></div>
              <div className="space-y-2">
                <Button type="button" variant="outline" className="w-full border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] hover:bg-[#F7F7F7]" onClick={() => social("google")}><GoogleG />Doorgaan met Google</Button>
                <Button type="button" variant="outline" className="w-full" onClick={() => social("lovable")}><LovableMark />Doorgaan met Lovable</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
