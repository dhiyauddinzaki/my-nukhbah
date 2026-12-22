import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";
import { HayaaIcon, type HayaaIconName } from "./HayaaIcon";

export function HayaaNavItem({
  active,
  icon,
  asChild,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  active?: boolean;
  icon?: HayaaIconName;
  asChild?: boolean;
  href?: string;
}) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={cn("navitem", active && "on", className)}
      aria-current={active ? "page" : undefined}
      {...props}
    >
      {icon && <HayaaIcon name={icon} size={18} />}
      {children}
    </Component>
  );
}
