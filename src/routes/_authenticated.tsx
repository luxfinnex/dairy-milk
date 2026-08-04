import { createFileRoute, Outlet, redirect, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Milk, LayoutDashboard, ClipboardEdit, ListChecks, BarChart3, Users, Beef, LogOut, Menu, CalendarDays, ShoppingCart, Home as HomeIcon, Settings as SettingsIcon, UserCircle, Droplet, TrendingUp, History, Zap, AlertTriangle, Info, Archive } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { initTheme } from "@/lib/theme";
import { AIAssistant } from "@/components/ai-assistant";
import { SyncStatusPill } from "@/components/sync-status";
import { usePresence } from "@/hooks/use-presence";
import { BottomNav } from "@/components/bottom-nav";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: { next: location.href } });
    return { user: data.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const { isAdmin, user, isDeactivated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  usePresence(user?.id);
  useEffect(() => { initTheme(); }, []);

  const generalNav = [
    { to: "/quick-actions", label: "Quick Actions", icon: Zap },
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  ] as const;
  const productionNav = [
    { to: "/record", label: "Daily Milk Entry", icon: ClipboardEdit },
    { to: "/records", label: "Production Records", icon: ListChecks },
    { to: "/monthly-sheet", label: "Monthly Sheet", icon: CalendarDays },
    { to: "/reports", label: "Production Trends", icon: TrendingUp },
    { to: "/archived-cows", label: "Archived Cows", icon: Archive },
  ] as const;

  const salesNav = [
    { to: "/customers", label: "Customers", icon: UserCircle },
    { to: "/sales", label: "Daily Sales", icon: ShoppingCart },
    { to: "/sales-history", label: "Sales History", icon: History },
    { to: "/monthly-sales-sheet", label: "Monthly Sales Sheet", icon: CalendarDays },
    { to: "/family", label: "Family Use", icon: HomeIcon },
  ] as const;
  const otherNav = [
    { to: "/settings", label: "Settings", icon: SettingsIcon },
    { to: "/about", label: "About", icon: Info },
  ] as const;
  const adminNav = [
    { to: "/admin/cows", label: "Cows", icon: Beef },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/activity", label: "User Activity", icon: BarChart3 },
  ] as const;

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { next: "/quick-actions" } });
  }

  const Section = ({ title, items }: { title?: string; items: ReadonlyArray<{ to: string; label: string; icon: any }> }) => (
    <div className="space-y-1">
      {title && <div className="px-3 pt-3 pb-1 text-xs uppercase tracking-wider text-muted-foreground">{title}</div>}
      {items.map((item) => {
        const Icon = item.icon;
        const active = location.pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </div>
  );

  const NavLinks = () => (
    <nav className="space-y-1">
      <Section items={generalNav} />
      <Section title="Production" items={productionNav} />
      <Section title="Sales" items={salesNav} />
      <Section items={otherNav} />
      {isAdmin && <Section title="Admin" items={adminNav} />}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex w-64 flex-col bg-sidebar border-r border-sidebar-border p-4">
        <Link to="/dashboard" className="flex items-center gap-2 mb-6 px-2">
          <div className="h-10 w-10 rounded-xl bg-[image:var(--gradient-primary)] flex items-center justify-center">
            <Milk className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <div className="font-bold text-sidebar-foreground leading-tight">Family Dairy</div>
            <div className="text-xs text-muted-foreground">Farm Management</div>
          </div>
        </Link>
        <NavLinks />
        <div className="px-3 pb-2"><SyncStatusPill /></div>
        <div className="mt-auto pt-4 border-t border-sidebar-border space-y-2">
          <div className="px-3 text-xs text-muted-foreground truncate">{user?.email}</div>
          <Button variant="ghost" className="w-full justify-start" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-2" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden flex items-center justify-between gap-2 px-4 py-3 border-b bg-sidebar">
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-lg bg-[image:var(--gradient-primary)] flex items-center justify-center">
              <Milk className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-bold">Family Dairy</span>
          </Link>
          <div className="flex items-center gap-2">
            <SyncStatusPill />
            <Button variant="ghost" size="icon" onClick={() => setOpen((v) => !v)}>
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </header>
        {open && (
          <div className="md:hidden border-b bg-sidebar p-4">
            <NavLinks />
            <Button variant="ghost" className="w-full justify-start mt-2" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
          </div>
        )}

        <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8 overflow-auto">
          {isDeactivated && (
            <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 text-destructive-foreground px-4 py-3 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 mt-0.5 text-destructive shrink-0" />
              <div className="text-sm">
                <div className="font-semibold text-destructive">Your account has been deactivated.</div>
                <div className="text-destructive/90">You currently have read-only access. Contact an administrator to restore full access.</div>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
      <BottomNav />
      <AIAssistant />
    </div>
  );
}
