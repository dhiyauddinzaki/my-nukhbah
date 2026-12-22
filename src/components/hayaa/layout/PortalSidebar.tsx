import { Logo } from "@/components/logo";
import { PortalNav } from "@/components/portal-nav";
import { APP_CONFIG } from "@/config/constants";
import type { AppRole } from "@/features/auth/permissions";

export function PortalSidebar({ role }: { role: AppRole }) {
  return (
    <aside className="side-col">
      <div className="brand row g12" style={{ padding: "24px 20px 12px" }}>
        <Logo size={42} />
        <div className="brand-text col g4">
          <strong className="t16">{APP_CONFIG.name}</strong>
          <span className="t11 muted">Portal Pesantren</span>
        </div>
      </div>
      <div className="orn" style={{ margin: "8px 20px 12px" }} />
      <div className="sidebar-nav-wrap" style={{ padding: "10px 12px 24px" }}>
        <span className="navlabel">Menu utama</span>
        <PortalNav role={role} />
      </div>
    </aside>
  );
}