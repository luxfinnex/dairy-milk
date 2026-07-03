import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, CalendarDays, ClipboardEdit, ShoppingCart, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/quick-actions")({
  head: () => ({ meta: [{ title: "Quick Actions — Family Dairy" }] }),
  component: QuickActions,
});

const actions = [
  { to: "/dashboard", label: "Dashboard", desc: "View farm overview and KPIs", icon: LayoutDashboard, emoji: "📊" },
  { to: "/monthly-sheet", label: "Monthly Milk Sheets", desc: "Printable monthly production record", icon: CalendarDays, emoji: "📄" },
  { to: "/record", label: "Milk Entry", desc: "Record morning and evening milking", icon: ClipboardEdit, emoji: "🥛" },
  { to: "/sales", label: "Sales Entry", desc: "Log today's milk sales", icon: ShoppingCart, emoji: "💰" },
] as const;

function QuickActions() {
  const { user } = useAuth();
  const name = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0];
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const dateStr = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="max-w-5xl mx-auto space-y-8 py-6 animate-in fade-in duration-500">
      <div className="text-center space-y-2">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
          Welcome back{name ? `, ${name}` : ""}! 👋
        </h1>
        <p className="text-lg text-muted-foreground">What would you like to do today?</p>
        <p className="text-sm text-muted-foreground">{dateStr} · {timeStr}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link key={a.to} to={a.to} className="group">
              <Card className="p-6 h-full transition-all hover:shadow-lg hover:-translate-y-0.5 hover:border-primary cursor-pointer">
                <div className="flex items-start gap-4">
                  <div className="h-14 w-14 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-3xl shrink-0">
                    <span aria-hidden>{a.emoji}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-primary" />
                      <h2 className="text-xl font-semibold">{a.label}</h2>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{a.desc}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="text-center">
        <Button asChild variant="ghost">
          <Link to="/dashboard">Skip to Dashboard →</Link>
        </Button>
      </div>
    </div>
  );
}
