"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { HayaaButton } from "./HayaaButton";
import { HayaaIcon } from "./HayaaIcon";

export function HayaaModal({
  open,
  title,
  description,
  children,
  footer,
  onClose,
  className,
}: {
  open: boolean;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  onClose: () => void;
  className?: string;
}) {
  const titleId = useId();

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className={cn("modal", className)} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-header">
          <div className="col g4">
            <h2 id={titleId} className="t20 w7">{title}</h2>
            {description && <p className="t13 muted">{description}</p>}
          </div>
          <HayaaButton variant="ghost" size="sm" iconOnly aria-label="Tutup dialog" onClick={onClose}>
            <HayaaIcon name="x" size={16} />
          </HayaaButton>
        </header>
        {children && <div className="modal-body">{children}</div>}
        {footer && <footer className="modal-footer">{footer}</footer>}
      </section>
    </div>
  );
}
