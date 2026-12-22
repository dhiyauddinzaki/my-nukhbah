import { cn } from "@/lib/utils";

export function HayaaProvider({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("hayaa-ui", className)} {...props} />;
}