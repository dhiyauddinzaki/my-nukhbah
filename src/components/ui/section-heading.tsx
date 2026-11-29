import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

const toneStyles = {
  amber: {
    header: "border-amber-200 bg-amber-100/80 dark:border-amber-900 dark:bg-amber-950/55",
    icon: "bg-white/75 text-amber-800 dark:bg-amber-900/70 dark:text-amber-100",
    eyebrow: "text-amber-800 dark:text-amber-200",
  },
  emerald: {
    header: "border-emerald-200 bg-emerald-100/80 dark:border-emerald-900 dark:bg-emerald-950/55",
    icon: "bg-white/75 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-100",
    eyebrow: "text-emerald-800 dark:text-emerald-200",
  },
  indigo: {
    header: "border-indigo-200 bg-indigo-100/80 dark:border-indigo-900 dark:bg-indigo-950/55",
    icon: "bg-white/75 text-indigo-800 dark:bg-indigo-900/70 dark:text-indigo-100",
    eyebrow: "text-indigo-800 dark:text-indigo-200",
  },
  rose: {
    header: "border-rose-200 bg-rose-100/80 dark:border-rose-900 dark:bg-rose-950/55",
    icon: "bg-white/75 text-rose-800 dark:bg-rose-900/70 dark:text-rose-100",
    eyebrow: "text-rose-800 dark:text-rose-200",
  },
  sky: {
    header: "border-sky-200 bg-sky-100/80 dark:border-sky-900 dark:bg-sky-950/55",
    icon: "bg-white/75 text-sky-800 dark:bg-sky-900/70 dark:text-sky-100",
    eyebrow: "text-sky-800 dark:text-sky-200",
  },
  teal: {
    header: "border-teal-200 bg-teal-100/80 dark:border-teal-900 dark:bg-teal-950/55",
    icon: "bg-white/75 text-teal-800 dark:bg-teal-900/70 dark:text-teal-100",
    eyebrow: "text-teal-800 dark:text-teal-200",
  },
  violet: {
    header: "border-violet-200 bg-violet-100/80 dark:border-violet-900 dark:bg-violet-950/55",
    icon: "bg-white/75 text-violet-800 dark:bg-violet-900/70 dark:text-violet-100",
    eyebrow: "text-violet-800 dark:text-violet-200",
  },
} as const;

type Tone = keyof typeof toneStyles;

export function SectionHeading({
  icon: Icon,
  title,
  description,
  eyebrow,
  tone = "teal",
  as: Heading = "h2",
  children,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  eyebrow?: string;
  tone?: Tone;
  as?: "h2" | "h3";
  children?: ReactNode;
  className?: string;
}) {
  const styles = toneStyles[tone];

  return (
    <header className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${styles.header} ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          {eyebrow && <p className={`text-[10px] font-extrabold uppercase tracking-[.14em] ${styles.eyebrow}`}>{eyebrow}</p>}
          <Heading className="text-base font-bold tracking-tight sm:text-lg">{title}</Heading>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
