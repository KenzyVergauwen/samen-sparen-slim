import { useEffect } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type T = Database["public"]["Tables"];
export type Household = T["households"]["Row"];
export type Account = T["accounts"]["Row"];
export type Pot = T["pots"]["Row"];
export type Income = T["incomes"]["Row"];
export type Tx = T["transactions"]["Row"];
export type Member = T["household_members"]["Row"];

export type HouseholdData = {
  userId: string;
  household: Household | null;
  members: Member[];
  accounts: Account[];
  pots: Pot[];
  incomes: Income[];
  transactions: Tx[];
};

const num = <R extends Record<string, unknown>>(rows: R[], keys: (keyof R)[]): R[] =>
  rows.map((r) => {
    const c = { ...r };
    for (const k of keys) c[k] = Number(c[k]) as R[keyof R];
    return c;
  });

async function fetchHousehold(): Promise<HouseholdData> {
  const { data: u } = await supabase.auth.getUser();
  const userId = u.user?.id;
  if (!userId) throw new Error("Niet ingelogd");
  const { data: mem, error } = await supabase.from("household_members").select("household_id").eq("user_id", userId).limit(1);
  if (error) throw error;
  const hid = mem?.[0]?.household_id;
  if (!hid) return { userId, household: null, members: [], accounts: [], pots: [], incomes: [], transactions: [] };
  const [h, m, a, p, i, t] = await Promise.all([
    supabase.from("households").select("*").eq("id", hid).single(),
    supabase.from("household_members").select("*").eq("household_id", hid),
    supabase.from("accounts").select("*").eq("household_id", hid).order("created_at"),
    supabase.from("pots").select("*").eq("household_id", hid).order("created_at"),
    supabase.from("incomes").select("*").eq("household_id", hid).order("created_at"),
    supabase.from("transactions").select("*").eq("household_id", hid).order("created_at", { ascending: false }).limit(200),
  ]);
  for (const r of [h, m, a, p, i, t]) if (r.error) throw r.error;
  return {
    userId,
    household: h.data,
    members: m.data ?? [],
    accounts: num(a.data ?? [], ["unassigned", "goal_target"]),
    pots: num(p.data ?? [], ["balance", "monthly_budget"]),
    incomes: num(i.data ?? [], ["amount"]),
    transactions: num(t.data ?? [], ["amount"]),
  };
}

export const householdQuery = queryOptions({ queryKey: ["household"], queryFn: fetchHousehold });

export function useHousehold() {
  return useSuspenseQuery(householdQuery).data;
}

/** Live sync: re-fetch whenever the partner changes something. */
export function useHouseholdRealtime(householdId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!householdId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribedOnce = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => qc.invalidateQueries({ queryKey: ["household"] }), 250);
    };
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.realtime.setAuth().then(() => {
      channel = supabase
        .channel(`household:${householdId}`, { config: { private: true } })
        .on("broadcast", { event: "changed" }, refresh)
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            if (subscribedOnce) refresh();
            subscribedOnce = true;
          }
        });
    });
    return () => {
      clearTimeout(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [householdId, qc]);
}

/** Runs a write, refreshes data, and surfaces Dutch-friendly errors. */
export function errMsg(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Er ging iets mis. Probeer het opnieuw.";
}
