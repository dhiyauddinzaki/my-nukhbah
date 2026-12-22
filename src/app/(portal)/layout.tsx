import { PortalShell } from "@/components/hayaa/layout/PortalShell";
import { requireProfile } from "@/features/auth/session";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  return (
    <PortalShell displayName={profile.displayName} role={profile.role}>
      {children}
    </PortalShell>
  );
}
