import { Link, useLocation } from "@tanstack/react-router";
import { Zap, LayoutDashboard, ClipboardEdit, ShoppingCart, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/quick-actions", label: "Home", icon: Zap },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/record", label: "Milk", icon: ClipboardEdit },
  { to: "/sales", label: "Sales", icon: ShoppingCart },
  { to: "/monthly-sheet", label: "Sheets", icon: CalendarDays },
] as const;

export function BottomNav() {
  const location = useLocation();
  return (
    <nav
      aria-label="Primary"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border/60 bg-background/80 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = location.pathname === to;
          return (
            <li key={to}>
              <Link
                to={to}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-xl transition-all",
                    active
                      ? "bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-elegant)]"
                      : "bg-transparent",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
