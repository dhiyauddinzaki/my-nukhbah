import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-55",
  {
    variants: {
      variant: {
        default: "bg-primary text-white hover:brightness-110",
        outline: "border border-border bg-card text-foreground hover:bg-muted",
        gold: "bg-amber-400 text-amber-950 hover:bg-amber-500",
        soft: "bg-teal-50 text-teal-900 hover:bg-teal-100 dark:bg-teal-950/40 dark:text-teal-100",
        ghost: "bg-transparent text-foreground hover:bg-muted",
        danger: "bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-100",
      },
      size: {
        default: "min-h-11 px-4 text-sm",
        sm: "min-h-9 rounded-lg px-3 text-xs",
        lg: "min-h-13 rounded-xl px-6 text-sm",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  asChild,
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonStyles> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
