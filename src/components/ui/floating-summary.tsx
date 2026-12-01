import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";

const tones = {
  teal: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200",
  rose: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200",
  indigo: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200",
  emerald: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
} as const;

export type FloatingSummaryItem = {
  label: string;
  value: string | number;
  note?: string;
  icon: LucideIcon;
  tone?: keyof typeof tones;
  progress?: {
    value: number;
    label: string;
  };
};

export function FloatingSummary({
  title,
  description,
  icon,
  tone = "teal",
  items,
  children,
  columns = 4,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  tone?: "amber" | "emerald" | "indigo" | "rose" | "sky" | "teal" | "violet";
  items: FloatingSummaryItem[];
  children?: ReactNode;
  columns?: 3 | 4;
}) {
  const columnClass = columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";

  return (
    <section className="floating-card relative z-10 mx-auto -mt-8 w-[calc(100%_-_2rem)] max-w-4xl space-y-3 rounded-2xl border border-border bg-card/95 p-3 backdrop-blur sm:p-4">
      <SectionHeading icon={icon} title={title} description={description} tone={tone}>
        {children}
      </SectionHeading>
      <div className={`grid gap-2 sm:grid-cols-2 ${columnClass}`}>
        {items.map((item) => {
          const Icon = item.icon;
          const progress = item.progress ? Math.max(0, Math.min(100, item.progress.value)) : null;
          return (
            <article key={item.label} className="min-w-0 rounded-xl border border-border/80 bg-background/70 p-3">
              <div className="flex items-start gap-2.5">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tones[item.tone ?? "teal"]}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-muted-foreground">{item.label}</p>
                  <p className="mt-0.5 text-xl font-extrabold leading-tight tabular-nums">{item.value}</p>
                  {item.note && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.note}</p>}
                </div>
              </div>
              {item.progress && (
                <div className="mt-3">
                  <div
                    role="img"
                    aria-label={`${item.progress.label}: ${Math.round(progress ?? 0)}%`}
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-muted-foreground">{item.progress.label}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
