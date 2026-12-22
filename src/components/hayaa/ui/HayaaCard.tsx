import { cn } from "@/lib/utils";

type HayaaCardProps = React.ComponentProps<"div"> & {
  padding?: "none" | "20" | "24";
};

export function HayaaCard({ padding = "none", className, ...props }: HayaaCardProps) {
  return (
    <div
      className={cn(
        "card",
        padding === "20" && "p20",
        padding === "24" && "p24",
        className,
      )}
      {...props}
    />
  );
}