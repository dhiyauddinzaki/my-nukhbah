"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, BookOpen, CalendarDays, ChartNoAxesColumn, House, LayoutDashboard, Menu, NotebookText, Sparkles, X } from "lucide-react";
import { canAccess, sections, type AppRole, type Section } from "@/features/auth/permissions";
import { cn } from "@/lib/utils";

const icons = {
  admin: LayoutDashboard,
  asrama: House,
  pembinaan: BookOpen,
  mutamayyizun: Award,
  ekstra: Sparkles,
  portfolio: NotebookText,
  kalender: CalendarDays,
  "rekap-admin": ChartNoAxesColumn,
};

export function PortalNav({ role }: { role: AppRole }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = (Object.keys(sections) as Section[]).filter((item) => canAccess(role, item));
  const primaryCount = items.length > 5 ? 4 : 5;
  const primaryItems = items.slice(0, primaryCount);
  const overflowItems = items.slice(primaryCount);
  const overflowActive = overflowItems.some((item) => {
    const href = `/${item}`;
    return pathname === href || pathname.startsWith(href + "/");
  });

  useEffect(() => setMenuOpen(false), [pathname]);

  const renderLink = (item: Section, mobile = false) => {
    const href = `/${item}`;
    const active = pathname === href || pathname.startsWith(href + "/");
    const Icon = icons[item];
    return (
      <Link
        key={item}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(mobile ? "phone-nav-item" : "navitem", active && "on")}
      >
        <Icon className="size-[18px] shrink-0" aria-hidden />
        <span>{sections[item].label}</span>
      </Link>
    );
  };

  return (
    <>
      <nav aria-label="Menu utama" className="nav-items col g6 desktop-nav">
        {items.map((item) => renderLink(item))}
      </nav>

      <nav aria-label="Menu utama phone" className="phone-nav">
        {primaryItems.map((item) => renderLink(item, true))}
        {overflowItems.length > 0 && (
          <button
            type="button"
            className={cn("phone-nav-item", overflowActive && "on")}
            aria-label="Buka menu navigasi lainnya"
            aria-expanded={menuOpen}
            aria-controls="phone-navigation-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Menu className="size-[18px]" aria-hidden />
            <span>Menu</span>
          </button>
        )}
      </nav>

      {menuOpen && (
        <>
          <button
            type="button"
            className="phone-menu-backdrop"
            aria-label="Tutup menu navigasi"
            onClick={() => setMenuOpen(false)}
          />
          <section id="phone-navigation-menu" className="phone-menu-panel" aria-label="Navigasi lainnya">
            <header className="phone-menu-header">
              <strong>Navigasi lainnya</strong>
              <button type="button" aria-label="Tutup menu" onClick={() => setMenuOpen(false)}>
                <X className="size-5" aria-hidden />
              </button>
            </header>
            <div className="phone-menu-list">
              {overflowItems.map((item) => renderLink(item))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
