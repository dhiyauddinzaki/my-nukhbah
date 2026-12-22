"use client";

import { cn } from "@/lib/utils";

export type HayaaSegmentItem = {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
};

export function HayaaSegment({
  items,
  value,
  onValueChange,
  label,
  className,
}: {
  items: HayaaSegmentItem[];
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn("seg", className)} role="radiogroup" aria-label={label}>
      {items.map((item) => (
        <button
          type="button"
          key={item.value}
          className={item.value === value ? "on" : undefined}
          role="radio"
          aria-checked={item.value === value}
          disabled={item.disabled}
          onClick={() => onValueChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function HayaaChip({
  selected,
  className,
  ...props
}: React.ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button
      type="button"
      className={cn("chip", selected && "on", className)}
      aria-pressed={selected}
      {...props}
    />
  );
}

export type HayaaTabItem = {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
};

export function HayaaTabs({
  items,
  value,
  onValueChange,
  label,
  className,
}: {
  items: HayaaTabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn("tabs", className)} role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          type="button"
          key={item.value}
          role="tab"
          aria-selected={item.value === value}
          disabled={item.disabled}
          className={cn("tab", item.value === value && "on")}
          onClick={() => onValueChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export type HayaaTone = "teal" | "indigo" | "amber" | "emerald" | "violet" | "sky" | "rose";

export function HayaaBadge({
  tone = "teal",
  dot,
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: HayaaTone; dot?: boolean }) {
  return (
    <span className={cn("badge", `tone-${tone}`, className)} {...props}>
      {dot && <span className="dot" aria-hidden="true" />}
      {props.children}
    </span>
  );
}
