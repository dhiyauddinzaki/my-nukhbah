import { CalendarDays, LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/config/constants";
import { signOut } from "@/features/auth/actions";
import { roleLabel, type AppRole } from "@/features/auth/permissions";

export function PortalTopbar({ displayName, role }: { displayName: string; role: AppRole }) {
  const today = new Date();
  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: APP_CONFIG.timeZone,
  }).format(today);
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: APP_CONFIG.timeZone }).format(today);

  return (
    <header className="topbar">
      <div className="grow">
        <p className="t16 w7">{displayName}</p>
        <p className="t12 muted">{roleLabel[role]}</p>
      </div>
      <div className="row g10">
        <p className="row g6 t12 muted topbar-date">
          <CalendarDays className="size-4" aria-hidden />
          <time dateTime={todayIso}>{todayLabel}</time>
        </p>
        <ThemeToggle />
        <form action={signOut}>
          <Button variant="outline" type="submit" aria-label="Keluar" className="w-11 px-0">
            <LogOut className="size-4" aria-hidden />
          </Button>
        </form>
      </div>
    </header>
  );
}