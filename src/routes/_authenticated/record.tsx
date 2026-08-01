import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { fetchActiveCows, type Cow } from "@/lib/dairy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/record")({
  head: () => ({ meta: [{ title: "Record Milk — Family Dairy Farm" }] }),
  component: RecordPage,
});

const baseSchema = z.object({
  cow_id: z.string().uuid("Select a cow"),
  record_date: z.string().min(1),
});

function RecordPage() {
  const navigate = useNavigate();
  const { isDeactivated } = useAuth();
  const [cows, setCows] = useState<Cow[]>([]);
  const [cowId, setCowId] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [morning, setMorning] = useState("");
  const [evening, setEvening] = useState("");
  const [existing, setExisting] = useState<{ morning_milk: number; evening_milk: number } | null>(null);
  const [savingM, setSavingM] = useState(false);
  const [savingE, setSavingE] = useState(false);

  useEffect(() => { fetchActiveCows().then(setCows); }, []);

  // Load existing record when cow+date changes so user sees current values
  useEffect(() => {
    if (!cowId || !date) { setExisting(null); return; }
    (async () => {
      const { data } = await supabase
        .from("milk_records")
        .select("morning_milk, evening_milk")
        .eq("cow_id", cowId)
        .eq("record_date", date)
        .maybeSingle();
      if (data) {
        setExisting({ morning_milk: Number(data.morning_milk), evening_milk: Number(data.evening_milk) });
      } else {
        setExisting(null);
      }
    })();
  }, [cowId, date]);

  async function saveField(field: "morning" | "evening") {
    const parsed = baseSchema.safeParse({ cow_id: cowId, record_date: date });
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);

    const raw = field === "morning" ? morning : evening;
    if (raw === "") return toast.error(`Enter ${field} value`);
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 200) {
      return toast.error("Value must be between 0 and 200");
    }

    if (field === "morning") setSavingM(true); else setSavingE(true);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      setSavingM(false); setSavingE(false);
      return toast.error("Not signed in");
    }

    // Preserve the other field by reading existing first, then upserting both
    const { data: current } = await supabase
      .from("milk_records")
      .select("morning_milk, evening_milk")
      .eq("cow_id", cowId)
      .eq("record_date", date)
      .maybeSingle();

    const payload = {
      cow_id: cowId,
      record_date: date,
      morning_milk: field === "morning" ? value : Number(current?.morning_milk ?? 0),
      evening_milk: field === "evening" ? value : Number(current?.evening_milk ?? 0),
      entered_by: userData.user.id,
    };

    const { error } = await supabase
      .from("milk_records")
      .upsert(payload, { onConflict: "cow_id,record_date" });

    setSavingM(false); setSavingE(false);
    if (error) return toast.error(error.message);
    toast.success(`${field === "morning" ? "Morning" : "Evening"} saved`);
    setExisting({ morning_milk: payload.morning_milk, evening_milk: payload.evening_milk });
    if (field === "morning") setMorning(""); else setEvening("");
  }

  return (
    <div className="max-w-xl mx-auto">
      <Card className="shadow-[var(--shadow-elegant)]">
        <CardHeader>
          <CardTitle>Record Milk Production</CardTitle>
          <CardDescription>Save morning and evening independently — at any time of day.</CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset disabled={isDeactivated} className="space-y-4 disabled:opacity-60">
            <div className="space-y-4">
            <div className="space-y-2">
              <Label>Cow</Label>
              <Select value={cowId} onValueChange={setCowId}>
                <SelectTrigger><SelectValue placeholder="Select cow" /></SelectTrigger>
                <SelectContent>
                  {cows.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} max={format(new Date(), "yyyy-MM-dd")} />
            </div>

            {existing && (
              <div className="rounded-lg border p-3 text-sm bg-muted/40">
                <div className="font-medium mb-1">Existing record for this cow & date</div>
                <div className="flex gap-6">
                  <div><span className="text-muted-foreground">Morning:</span> <span className="font-semibold text-green-700">{existing.morning_milk.toFixed(1)} L</span></div>
                  <div><span className="text-muted-foreground">Evening:</span> <span className="font-semibold">{existing.evening_milk.toFixed(1)} L</span></div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 rounded-lg border p-3" style={{ borderColor: "#15803d" }}>
                <Label htmlFor="m" className="text-green-700 font-semibold">Morning (L)</Label>
                <Input id="m" type="number" inputMode="decimal" step="0.1" min="0" max="200" value={morning} onChange={(e) => setMorning(e.target.value)} placeholder="e.g. 3.0" />
                <Button type="button" className="w-full" disabled={savingM || !cowId || morning === ""} onClick={() => saveField("morning")}>
                  {savingM ? "Saving…" : "Save Morning"}
                </Button>
              </div>
              <div className="space-y-2 rounded-lg border p-3">
                <Label htmlFor="e" className="font-semibold">Evening (L)</Label>
                <Input id="e" type="number" inputMode="decimal" step="0.1" min="0" max="200" value={evening} onChange={(e) => setEvening(e.target.value)} placeholder="e.g. 2.8" />
                <Button type="button" variant="secondary" className="w-full" disabled={savingE || !cowId || evening === ""} onClick={() => saveField("evening")}>
                  {savingE ? "Saving…" : "Save Evening"}
                </Button>
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Morning and Evening are saved independently. Saving one never overwrites the other.
            </p>
            <Button variant="ghost" className="w-full" onClick={() => navigate({ to: "/records" })}>View records</Button>
            </div>
          </fieldset>
        </CardContent>
      </Card>
    </div>
  );
}
