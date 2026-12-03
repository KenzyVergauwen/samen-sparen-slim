import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useHousehold } from "@/hooks/use-household";
import { Button } from "@/components/ui/button";

export function DemoButton() {
  const { household } = useHousehold();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      disabled={busy}
      onClick={async () => {
        if (!household) return;
        setBusy(true);
        const { error } = await supabase.rpc("load_demo", { _hid: household.id });
        setBusy(false);
        if (error) { toast.error(errMsg(error)); return; }
        toast.success("Demodata geladen — kijk gerust rond!");
        void qc.invalidateQueries({ queryKey: ["household"] });
      }}
    >
      <Sparkles />Demo Data laden
    </Button>
  );
}
