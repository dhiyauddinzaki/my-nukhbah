"use client";

import { cn } from "@/lib/utils";
import { HayaaButton } from "./HayaaButton";
import { HayaaIcon, type HayaaIconName } from "./HayaaIcon";
import type { HayaaTone } from "./HayaaControls";

export function HayaaAlert({
  tone = "teal",
  title,
  icon = "info",
  children,
  className,
  role = "alert",
}: {
  tone?: HayaaTone;
  title?: React.ReactNode;
  icon?: HayaaIconName;
  children?: React.ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  return (
    <div className={cn("alert", `tone-${tone}`, className)} role={role}>
      <HayaaIcon name={icon} size={20} />
      <div className="col g4">
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

export function HayaaToast({
  tone = "teal",
  title,
  description,
  onClose,
  className,
}: {
  tone?: HayaaTone;
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("toast", `tone-${tone}`, className)} role="status" aria-live="polite">
      <span className="ibox sm"><HayaaIcon name="check" size={16} /></span>
      <div className="grow">
        <strong className="t13">{title}</strong>
        {description && <p className="t12 muted">{description}</p>}
      </div>
      {onClose && (
        <HayaaButton variant="ghost" size="sm" iconOnly aria-label="Tutup peringatan" onClick={onClose}>
          <HayaaIcon name="x" size={16} />
        </HayaaButton>
      )}
    </div>
  );
}

export function HayaaEmptyState({
  icon = "file",
  title,
  description,
  action,
  className,
}: {
  icon?: HayaaIconName;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("empty-state", className)}>
      <span className="ibox lg tone-teal"><HayaaIcon name={icon} size={24} /></span>
      <div className="col g6 center">
        <strong className="t16">{title}</strong>
        {description && <p className="t13 muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
