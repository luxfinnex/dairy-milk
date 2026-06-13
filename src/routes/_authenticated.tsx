import { createFileRoute, Outlet, redirect, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Milk, LayoutDashboard, ClipboardEdit, ListChecks, BarChart3, Users, Beef, LogOut, Menu, CalendarDays, ShoppingCart, Home as HomeIcon, Settings as SettingsIcon, UserCircle, Droplet, TrendingUp, History } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { initTheme } from "@/lib/theme";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const { isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const nav = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/record", label: "Production", icon: ClipboardEdit },
    { to: "/customers", label: "Customers", icon: UserCircle },
    { to: "/sales", label: "Sales", icon: ShoppingCart },
    { to: "/family", label: "Family Use", icon: HomeIcon },
    { to: "/records", label: "All Records", icon: ListChecks },
    { to: "/reports", label: "Reports", icon: BarChart3 },
    { to: "/monthly-sheet", label: "Monthly Sheet", icon: CalendarDays },
    { to: "/settings", label: "Settings", icon: SettingsIcon },
  ] as const;
  const adminNav = [
    { to: "/admin/cows", label: "Cows", icon: Beef },
    { to: "/admin/users", label: "Users", icon: Users },
  ] as const;

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  }

  const NavLinks = () => (
    <nav className="space-y-1">
      {nav.map((item) => {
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
      {isAdmin && (
        <>
          <div className="px-3 pt-4 pb-1 text-xs uppercase tracking-wider text-muted-foreground">Admin</div>
          {adminNav.map((item) => {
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
        </>
      )}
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
          <Button variant="ghost" size="icon" onClick={() => setOpen((v) => !v)}>
            <Menu className="h-5 w-5" />
          </Button>
        </header>
        {open && (
          <div className="md:hidden border-b bg-sidebar p-4">
            <NavLinks />
            <Button variant="ghost" className="w-full justify-start mt-2" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
          </div>
        )}

        <main className="flex-1 p-4 md:p-8 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
