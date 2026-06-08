import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { fetchCows, type Cow } from "@/lib/dairy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";

export const Route = createFileRoute("/_authenticated/record")({
  head: () => ({ meta: [{ title: "Record Milk — Family Dairy Farm" }] }),
  component: RecordPage,
});

const schema = z.object({
  cow_id: z.string().uuid("Select a cow"),
  record_date: z.string().min(1),
  morning_milk: z.number().min(0).max(200),
  evening_milk: z.number().min(0).max(200),
});

function RecordPage() {
  const navigate = useNavigate();
  const [cows, setCows] = useState<Cow[]>([]);
  const [cowId, setCowId] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [morning, setMorning] = useState("");
  const [evening, setEvening] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchCows().then(setCows); }, []);

  const total = (Number(morning) || 0) + (Number(evening) || 0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({
      cow_id: cowId,
      record_date: date,
      morning_milk: Number(morning) || 0,
      evening_milk: Number(evening) || 0,
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setLoading(true);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return toast.error("Not signed in");
    const { error } = await supabase.from("milk_records").upsert(
      {
        cow_id: parsed.data.cow_id,
        record_date: parsed.data.record_date,
        morning_milk: parsed.data.morning_milk,
        evening_milk: parsed.data.evening_milk,
        entered_by: userData.user.id,
      },
      { onConflict: "cow_id,record_date" },
    );
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Record saved");
    navigate({ to: "/records" });
  }

  return (
    <div className="max-w-xl mx-auto">
      <Card className="shadow-[var(--shadow-elegant)]">
        <CardHeader>
          <CardTitle>Record Milk Production</CardTitle>
          <CardDescription>Enter morning and evening litres for a cow on a date.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="m">Morning (L)</Label>
                <Input id="m" type="number" inputMode="decimal" step="0.1" min="0" max="200" value={morning} onChange={(e) => setMorning(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="e">Evening (L)</Label>
                <Input id="e" type="number" inputMode="decimal" step="0.1" min="0" max="200" value={evening} onChange={(e) => setEvening(e.target.value)} />
              </div>
            </div>
            <div className="bg-secondary rounded-lg p-4 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total</span>
              <span className="text-2xl font-bold text-primary">{total.toFixed(2)} L</span>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>{loading ? "Saving…" : "Save record"}</Button>
            <p className="text-xs text-muted-foreground text-center">Existing record for this cow + date will be updated.</p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
