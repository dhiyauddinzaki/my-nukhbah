import { CalendarDays, Clock3 } from "lucide-react";
import { MosqueHeaderScene } from "@/components/mosque-header-scene";
import { APP_CONFIG } from "@/config/constants";

export function HayaaPageHeader({
  eyebrow = APP_CONFIG.name,
  title,
  description,
  period,
  date,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  period?: string;
  date?: string;
  children?: React.ReactNode;
}) {
  const today = date ?? new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: APP_CONFIG.timeZone,
  }).format(new Date());

  return (
    <section className="hero page-hero">
      <MosqueHeaderScene />
      <p className="eyebrow page-hero-eyebrow">{eyebrow}</p>
      <h1 className="serif page-hero-title">{title}</h1>
      {description && <p className="page-hero-description">{description}</p>}
      <div className="row g8 wrap page-hero-chips">
        {period && <span className="hchip"><CalendarDays className="size-4" aria-hidden />{period}</span>}
        <span className="hchip"><Clock3 className="size-4" aria-hidden />{today}</span>
        {children}
      </div>
    </section>
  );
}