import { cn } from "@/lib/utils";

export type HayaaIconName =
  | "dash" | "house" | "book" | "award" | "spark" | "note" | "cal" | "chart"
  | "users" | "cap" | "search" | "bell" | "plus" | "cr" | "cl" | "cd"
  | "check" | "x" | "moon" | "sun" | "out" | "lock" | "user" | "dl"
  | "more" | "trophy" | "trend" | "clock" | "flame" | "file" | "info"
  | "pencil" | "bed" | "filter" | "eye" | "menu" | "star" | "msg";

type HayaaIconProps = React.ComponentProps<"i"> & {
  name: HayaaIconName;
  size?: 14 | 16 | 18 | 20 | 24 | 32;
};

export function HayaaIcon({ name, size = 18, className, ...props }: HayaaIconProps) {
  return (
    <i
      aria-hidden="true"
      className={cn("ic", `i-${name}`, `s${size}`, className)}
      {...props}
    />
  );
}