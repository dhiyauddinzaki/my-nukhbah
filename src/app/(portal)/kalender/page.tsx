import Link from "next/link";
import { notFound } from "next/navigation";
import { Prisma } from "@prisma/client";
import {
  BookOpenText,
  CalendarDays,
  CircleHelp,
  MapPin,
  Pencil,
  Share2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FloatingSummary } from "@/components/ui/floating-summary";
import { SectionHeading } from "@/components/ui/section-heading";
import { APP_CONFIG } from "@/config/constants";
import { canAccess } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { AcademicEventForm } from "@/features/calendar/event-form";
import { academicEventCategoryLabel, type AcademicEventCategoryValue } from "@/features/calendar/constants";
import { buildAcademicEventMessage, getWhatsAppShareUrl } from "@/features/whatsapp/messages";
import { db } from "@/lib/db";

type EventRecord = {
  id: string;
  title: string;
  details: string | null;
  category: AcademicEventCategoryValue;
  startDate: Date;
  endDate: Date;
  location: string | null;
  isPublished: boolean;
  createdBy: { displayName: string };
};

function monthValue(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function dateValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatDateRange(startDate: Date, endDate: Date) {
  return dateValue(startDate) === dateValue(endDate)
    ? formatDate(startDate)
    : `${formatDate(startDate)} – ${formatDate(endDate)}`;
}

const categoryTone: Record<AcademicEventCategoryValue, string> = {
  ACADEMIC: "indigo",
  EXAM: "rose",
  HOLIDAY: "amber",
  ACTIVITY: "violet",
  DEADLINE: "sky",
};

function getMonthCells(month: string, events: EventRecord[], today: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const leadingCells = (firstDay + 6) % 7;
  const cellCount = Math.ceil((leadingCells + daysInMonth) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const day = index - leadingCells + 1;
    if (day < 1 || day > daysInMonth) return null;
    const value = `${month}-${String(day).padStart(2, "0")}`;
    const activeEvents = events.filter((event) => dateValue(event.startDate) <= value && dateValue(event.endDate) >= value);
    return { day, value, isToday: value === today, activeEvents };
  });
}

export default async function AcademicCalendarPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireProfile();
  if (!canAccess(profile.role, "kalender")) notFound();

  const params = await searchParams;
  const academicYears = await db.academicYear.findMany({
    orderBy: [{ startDate: "desc" }, { name: "desc" }],
    select: { id: true, name: true, startDate: true, endDate: true, isActive: true },
  });
  const requestedYear = typeof params.year === "string" ? params.year : "";
  const selectedYear = academicYears.find((year) => year.id === requestedYear)
    ?? academicYears.find((year) => year.isActive)
    ?? academicYears[0]
    ?? null;
  const startMonth = selectedYear ? monthValue(selectedYear.startDate) : "";
  const endMonth = selectedYear ? monthValue(selectedYear.endDate) : "";
  const currentMonth = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_CONFIG.timeZone,
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  const currentDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_CONFIG.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const requestedMonth = typeof params.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month)
    ? params.month
    : "";
  const defaultMonth = selectedYear && currentMonth >= startMonth && currentMonth <= endMonth
    ? currentMonth
    : startMonth;
  const selectedMonth = selectedYear && requestedMonth >= startMonth && requestedMonth <= endMonth
    ? requestedMonth
    : defaultMonth;
  const [yearNumber, monthNumber] = selectedMonth.split("-").map(Number);
  const monthStart = new Date(Date.UTC(yearNumber, monthNumber - 1, 1));
  const monthEnd = new Date(Date.UTC(yearNumber, monthNumber, 0));
  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(monthStart);
  const requestedEditId = typeof params.edit === "string" && /^[0-9a-f-]{36}$/i.test(params.edit)
    ? params.edit
    : "";

  let events: EventRecord[] = [];
  let editEvent: EventRecord | null = null;
  let migrationMissing = false;
  if (selectedYear) {
    try {
      const [monthEvents, requestedEvent] = await Promise.all([
        db.academicCalendarEvent.findMany({
          where: {
            academicYearId: selectedYear.id,
            ...(profile.role === "ADMIN" ? {} : { isPublished: true }),
            startDate: { lte: monthEnd },
            endDate: { gte: monthStart },
          },
          include: { createdBy: { select: { displayName: true } } },
          orderBy: [{ startDate: "asc" }, { title: "asc" }],
        }),
        profile.role === "ADMIN" && requestedEditId
          ? db.academicCalendarEvent.findFirst({
              where: { id: requestedEditId, academicYearId: selectedYear.id },
              include: { createdBy: { select: { displayName: true } } },
            })
          : Promise.resolve(null),
      ]);
      events = monthEvents;
      editEvent = requestedEvent;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
        console.error("Tabel Kalender Akademik belum tersedia; migrasi belum diterapkan.", error);
        migrationMissing = true;
      } else {
        throw error;
      }
    }
  }

  const cells = getMonthCells(selectedMonth, events, currentDay);
  const agendaDays = cells.filter((cell) => cell && cell.activeEvents.length > 0).length;
  const daysInMonth = new Date(Date.UTC(yearNumber, monthNumber, 0)).getUTCDate();
  const agendaDayCoverage = daysInMonth ? Math.round(agendaDays / daysInMonth * 100) : 0;
  const agendaCategoryCount = new Set(events.map((event) => event.category)).size;
  const upcomingEvents = events.slice(0, 3);
  const yearProgress = selectedYear
    ? Math.min(100, Math.max(0, Math.round(
        (new Date(`${currentDay}T00:00:00.000Z`).getTime() - selectedYear.startDate.getTime())
        / (selectedYear.endDate.getTime() - selectedYear.startDate.getTime()) * 100,
      )))
    : 0;
  const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  return (
    <div className="space-y-5">
      <section className="hero calendar-hero">
        <p className="row g8 eyebrow" style={{ color: "#a9e4dc" }}>
          <CalendarDays className="size-4" aria-hidden />{APP_CONFIG.name} · kalender pesantren
        </p>
        <h1 className="serif" style={{ fontSize: "40px", maxWidth: "760px", marginTop: "12px" }}>Kalender Akademik</h1>
        <p className="row g8" style={{ marginTop: "18px", color: "#d7efe9" }}>
          <Sparkles className="size-4" aria-hidden />
          {selectedYear ? `${selectedYear.name} · ${monthLabel}` : "Agenda dan panduan kegiatan pesantren"}
        </p>
      </section>

      {selectedYear && !migrationMissing && (
        <FloatingSummary
          title="Ringkasan agenda"
          description={`${selectedYear.name} · ${monthLabel}`}
          icon={CalendarDays}
          tone="indigo"
          columns={3}
          items={[
            {
              label: "Agenda bulan ini",
              value: events.length,
              note: "Agenda yang dapat Anda lihat",
              icon: BookOpenText,
              tone: "indigo",
            },
            {
              label: "Hari beragenda",
              value: `${agendaDays}/${daysInMonth}`,
              note: "Tanggal dengan kegiatan terjadwal",
              icon: CalendarDays,
              tone: "teal",
              progress: { value: agendaDayCoverage, label: `${agendaDayCoverage}% hari dalam bulan ini` },
            },
            {
              label: "Jenis kegiatan",
              value: agendaCategoryCount,
              note: "Kategori agenda yang tercatat",
              icon: Sparkles,
              tone: "amber",
            },
          ]}
        />
      )}

      <section className="panel-form space-y-3 rounded-2xl border border-border p-4">
        <SectionHeading icon={CalendarDays} tone="indigo" title="Pilih periode agenda" description="Atur tahun ajaran dan bulan yang ingin dilihat." />
        <form action="/kalender" method="get" className="panel-form flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-end">
          <label className="grid flex-1 gap-1 text-sm font-semibold">
            Tahun ajaran
            <select name="year" defaultValue={selectedYear?.id ?? ""} className="min-h-11 rounded-xl border border-border bg-background px-3" disabled={academicYears.length === 0}>
              {academicYears.map((year) => <option key={year.id} value={year.id}>{year.name}{year.isActive ? " · Aktif" : ""}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Bulan
            <input type="month" name="month" min={startMonth || undefined} max={endMonth || undefined} defaultValue={selectedMonth} className="min-h-11 rounded-xl border border-border bg-background px-3" disabled={!selectedYear} />
          </label>
          <Button type="submit" disabled={!selectedYear}>Tampilkan agenda</Button>
        </form>
      </section>

      {migrationMissing && (
        <section role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <p className="font-bold">Kalender belum diaktifkan pada database ini.</p>
          <p className="mt-1">Tabel agenda belum tersedia. Terapkan migrasi kalender hanya setelah DATABASE_URL dan DIRECT_URL dipastikan menunjuk ke database development.</p>
        </section>
      )}

      {!selectedYear ? (
        <section className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <CalendarDays className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 font-bold">Tahun ajaran belum tersedia</h2>
          <p className="mt-1 text-sm text-muted-foreground">Admin perlu membuat tahun ajaran sebelum agenda dapat ditambahkan.</p>
        </section>
      ) : (
        <>
          <div className="calendar-layout">
          <section className="calendar-card overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <SectionHeading
              icon={CalendarDays}
              tone="teal"
              title={monthLabel}
              description="Agenda pesantren dan kegiatan penting"
            >
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-900/70 dark:text-teal-100">{events.length} agenda</span>
            </SectionHeading>
            <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[11px] font-bold text-muted-foreground sm:text-xs">
              {weekdays.map((day) => <span key={day} className="py-2">{day}</span>)}
            </div>
            <div className="grid grid-cols-7 calendar-grid">
              {cells.map((cell, index) => cell ? (
                <div key={cell.value} aria-label={`${cell.day} ${monthLabel}${cell.activeEvents.length ? `, ${cell.activeEvents.length} agenda` : ""}`}
                  className={`min-h-[58px] border-b border-r border-border p-1.5 sm:min-h-20 sm:p-2 ${cell.isToday ? "bg-teal-50/70 dark:bg-teal-950/20" : ""}`}>
                  <span className={`flex size-6 items-center justify-center rounded-full text-xs tabular-nums ${cell.isToday ? "bg-primary font-bold text-primary-foreground" : "text-foreground"}`}>{cell.day}</span>
                  {cell.activeEvents.length > 0 && (
                    <div className="mt-1 flex flex-col gap-1">
                      <span className={`ev tone-${categoryTone[cell.activeEvents[0].category]}`}>{cell.activeEvents[0].title}</span>
                      {cell.activeEvents.length > 1 && <span className="text-[10px] font-semibold muted">+{cell.activeEvents.length - 1} agenda</span>}
                    </div>
                  )}
                </div>
              ) : <div key={`empty-${index}`} aria-hidden className="min-h-[58px] border-b border-r border-border bg-muted/10 sm:min-h-20" />)}
            </div>
          </section>
          <aside className="col g16">
            <div className="card p20 col g12">
              <h3 className="w8 t16">Agenda terdekat</h3>
              {upcomingEvents.length > 0 ? upcomingEvents.map((event) => (
                <div key={event.id} className={`row g12 panel tone-${categoryTone[event.category]} calendar-agenda-item`}>
                  <span className="ibox sm"><CalendarDays className="size-4" aria-hidden /></span>
                  <div className="grow">
                    <p className="w7 t13">{event.title}</p>
                    <p className="t12 muted">{formatDateRange(event.startDate, event.endDate)} · {academicEventCategoryLabel[event.category]}</p>
                  </div>
                </div>
              )) : <p className="t13 muted">Belum ada agenda pada bulan ini.</p>}
            </div>
            <div className="card p20 col g12">
              <h3 className="w8 t16">Legenda</h3>
              <div className="row g8 wrap">
                {academicEventCategoryLabel && Object.entries(academicEventCategoryLabel).map(([category, label]) => (
                  <span key={category} className={`badge tone-${categoryTone[category as AcademicEventCategoryValue]}`}>{label}</span>
                ))}
              </div>
            </div>
            {selectedYear && (
              <div className="card p20 col g12">
                <div className="row between"><h3 className="w8 t16">{selectedYear.name}</h3><span className="badge tone-teal">Aktif</span></div>
                <div className="bar lg"><i style={{ width: `${yearProgress}%` }} /></div>
                <p className="t12 muted">{yearProgress}% tahun ajaran berjalan</p>
              </div>
            )}
          </aside>
          </div>

          <section className="space-y-3">
            <SectionHeading
              icon={Sparkles}
              tone="amber"
              eyebrow="Catat tanggalnya"
              title="Agenda bulan ini"
            >
              <span className="text-xs font-semibold text-muted-foreground">{selectedYear.name}</span>
            </SectionHeading>

            {events.length === 0 && !migrationMissing && (
              <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
                <CalendarDays className="mx-auto size-7 text-muted-foreground" aria-hidden />
                <p className="mt-2 text-sm font-semibold">Belum ada agenda untuk {monthLabel}.</p>
                {profile.role === "ADMIN" && !migrationMissing && <p className="mt-1 text-xs text-muted-foreground">Tambahkan agenda dan terbitkan agar dapat dilihat Wali Santri.</p>}
              </div>
            )}
            {events.length > 0 && (
              <ol className="space-y-3">
                {events.map((event) => {
                  const editHref = `/kalender?${new URLSearchParams({ year: selectedYear.id, month: selectedMonth, edit: event.id }).toString()}#kelola`;
                  const shareText = buildAcademicEventMessage({
                    pesantrenName: APP_CONFIG.pesantrenName,
                    title: event.title,
                    category: academicEventCategoryLabel[event.category],
                    dateRange: formatDateRange(event.startDate, event.endDate),
                    location: event.location,
                    details: event.details,
                  });

                  return (
                    <li key={event.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                      <article className="border-l-4 border-l-teal-600 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200">{academicEventCategoryLabel[event.category]}</span>
                          {!event.isPublished && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">Draf · Admin</span>}
                          <time className="text-xs font-semibold text-muted-foreground">{formatDateRange(event.startDate, event.endDate)}</time>
                        </div>
                        <h3 className="mt-3 flex items-start gap-2 text-lg font-bold">
                          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200">
                            <CalendarDays className="size-4" aria-hidden />
                          </span>
                          {event.title}
                        </h3>
                        {event.details && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{event.details}</p>}
                        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {event.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{event.location}</span>}
                          {profile.role === "ADMIN" && <span>Disiapkan oleh {event.createdBy.displayName}</span>}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {event.isPublished && (
                            <Button asChild variant="outline" className="min-h-9 px-3 text-xs">
                              <a href={getWhatsAppShareUrl(shareText)} target="_blank" rel="noopener noreferrer">
                                <Share2 className="size-4" aria-hidden />Bagikan via WhatsApp
                              </a>
                            </Button>
                          )}
                          {profile.role === "ADMIN" && (
                            <Button asChild variant="outline" className="min-h-9 px-3 text-xs">
                              <Link href={editHref}><Pencil className="size-4" aria-hidden />Ubah agenda</Link>
                            </Button>
                          )}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {profile.role === "ADMIN" && !migrationMissing && (
            <details id="kelola" open={!!editEvent} className="panel-form overflow-hidden rounded-2xl border border-border">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 bg-violet-100/80 px-4 dark:bg-violet-950/55 sm:px-5 [&::-webkit-details-marker]:hidden">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white/75 text-violet-800 dark:bg-violet-900/70 dark:text-violet-100">
                  {editEvent ? <Pencil className="size-5" aria-hidden /> : <CalendarDays className="size-5" aria-hidden />}
                </span>
                <span className="flex-1 font-bold">{editEvent ? "Ubah agenda" : "Tambah agenda akademik"}</span>
                <span className="text-xs font-semibold text-violet-800 dark:text-violet-200">Kelola</span>
              </summary>
              <div className="border-t border-border p-4 sm:p-5">
                <AcademicEventForm
                  academicYearId={selectedYear.id}
                  academicYearName={selectedYear.name}
                  month={selectedMonth}
                  event={editEvent ? {
                    id: editEvent.id,
                    title: editEvent.title,
                    details: editEvent.details,
                    category: editEvent.category,
                    startDate: dateValue(editEvent.startDate),
                    endDate: dateValue(editEvent.endDate),
                    location: editEvent.location,
                    isPublished: editEvent.isPublished,
                  } : null}
                />
              </div>
            </details>
          )}
        </>
      )}

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <SectionHeading icon={BookOpenText} tone="indigo" eyebrow="Panduan singkat" title="Cara mengikuti agenda" />
        <ol className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
          <li className="rounded-xl bg-muted/40 p-3"><span className="font-bold text-foreground">01 · Pilih periode.</span> Gunakan tahun ajaran dan bulan untuk melihat jadwal yang sesuai.</li>
          <li className="rounded-xl bg-muted/40 p-3"><span className="font-bold text-foreground">02 · Buka rincian.</span> Periksa tanggal, lokasi, dan keterangan agenda sebelum kegiatan.</li>
          <li className="rounded-xl bg-muted/40 p-3"><span className="font-bold text-foreground">03 · Bagikan bila perlu.</span> Tombol WhatsApp menyiapkan teks; pilih penerima dan kirim sendiri. Aplikasi tidak mengirim pesan otomatis.</li>
        </ol>
        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><CircleHelp className="mt-0.5 size-4 shrink-0" aria-hidden />Agenda draf hanya terlihat oleh Admin. Agenda yang diterbitkan dapat dibaca pengguna Kalender termasuk Wali Santri.</p>
      </section>
    </div>
  );
}
