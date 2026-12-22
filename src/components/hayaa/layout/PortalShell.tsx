import { PageStatePreserver } from "@/components/page-state-preserver";
import { HayaaProvider } from "@/components/hayaa/ui";
import type { AppRole } from "@/features/auth/permissions";
import { PortalSidebar } from "./PortalSidebar";
import { PortalTopbar } from "./PortalTopbar";

export function PortalShell({
  children,
  displayName,
  role,
}: {
  children: React.ReactNode;
  displayName: string;
  role: AppRole;
}) {
  return (
    <HayaaProvider className="app">
      <PageStatePreserver />
      <PortalSidebar role={role} />
      <div className="main-col">
        <PortalTopbar displayName={displayName} role={role} />
        <main className="content">{children}</main>
      </div>
    </HayaaProvider>
  );
}