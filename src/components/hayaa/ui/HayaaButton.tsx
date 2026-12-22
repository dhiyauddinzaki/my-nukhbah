import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export type HayaaButtonVariant = "primary" | "gold" | "soft" | "outline" | "ghost" | "danger";
export type HayaaButtonSize = "sm" | "md" | "lg";

type HayaaButtonProps = React.ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: HayaaButtonVariant;
  size?: HayaaButtonSize;
  iconOnly?: boolean;
};

const variantClasses: Record<HayaaButtonVariant, string> = {
  primary: "btn-primary",
  gold: "btn-gold",
  soft: "btn-soft",
  outline: "btn-outline",
  ghost: "btn-ghost",
  danger: "btn-danger",
};

export function HayaaButton({
  asChild,
  variant = "primary",
  size = "md",
  iconOnly,
  className,
  ...props
}: HayaaButtonProps) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={cn(
        "btn",
        variantClasses[variant],
        size === "sm" && "btn-sm",
        size === "lg" && "btn-lg",
        iconOnly && "btn-icon",
        className,
      )}
      {...props}
    />
  );
}