import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, BookOpen, BookOpenCheck, CalendarDays, ClipboardCheck, Sparkles, UsersRound } from "lucide-react";
import { FloatingSummary } from "@/components/ui/floating-summary";
import { SectionHeading } from "@/components/ui/section-heading";
import { APP_CONFIG } from "@/config/constants";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { canAccess } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { IntensiveForm } from "@/features/extras/intensive-form";
import { extraPrograms } from "@/features/extras/constants";
import { getWeekEnd, getWeekStart, parseIsoWeek } from "@/features/extras/week";
import { UmmiForm } from "@/features/extras/ummi-form";
import { db } from "@/lib/db";
import { z } from "zod";

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_CONFIG.timeZone }).format(new Date());
}

export default async function ExtraPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireProfile();
  if (!canAccess(profile.role, "ekstra")) notFound();

  const { halaqah: halaqahParam, week: weekParam, program: programParam } = await searchParams;
  const period = await getActiveSemester();
  const assignedPrograms = period
    ? profile.role === "ADMIN"
      ? extraPrograms.map(({ value }) => value)
      : (await db.extraHalaqah.findMany({
          where: { semesterId: period.id, teacherId: profile.id },
          select: { program: true },
          distinct: ["program"],
        })).map(({ program }) => program)
    : [];
  const requestedProgram = extraPrograms.some(({ value }) => value === programParam)
    ? programParam as (typeof extraPrograms)[number]["value"]
    : null;
  const program = requestedProgram && assignedPrograms.includes(requestedProgram)
    ? requestedProgram
    : assignedPrograms[0] ?? "TAHFIZH_INTENSIF";
  const visiblePrograms = extraPrograms.filter(({ value }) => assignedPrograms.includes(value));
  const halaqahs = period
    ? await db.extraHalaqah.findMany({
        where: {
          semesterId: period.id,
          program,
          ...(profile.role === "MUSYRIF" ? { teacherId: profile.id } : {}),
        },
        include: {
          teacher: { select: { displayName: true } },
          members: {
            include: { student: { select: { id: true, nis: true, fullName: true } } },
            orderBy: { student: { fullName: "asc" } },
          },
        },
        orderBy: { name: "asc" },
      })
    : [];
  const requestedHalaqah = typeof halaqahParam === "string" && z.uuid().safeParse(halaqahParam).success ? halaqahParam : "";
  const selectedHalaqah = halaqahs.find(({ id }) => id === requestedHalaqah) ?? halaqahs[0];

  const todayWeek = getWeekStart(new Date(`${todayIso()}T00:00:00.000Z`));
  const todayWeekEnd = getWeekEnd(todayWeek);
  const defaultWeekStart = period && (todayWeekEnd < period.startDate || todayWeek > period.endDate)
    ? getWeekStart(period.startDate)
    : todayWeek;
  const requestedWeekStart = typeof weekParam === "string" ? parseIsoWeek(weekParam) : null;
  const requestedWeekEnd = requestedWeekStart ? getWeekEnd(requestedWeekStart) : null;
  const weekInPeriod = !period || !requestedWeekStart || !requestedWeekEnd
    || (requestedWeekEnd >= period.startDate && requestedWeekStart <= period.endDate);
  const selectedWeekStart = requestedWeekStart && weekInPeriod ? requestedWeekStart : defaultWeekStart;
  const weekStartDate = selectedWeekStart.toISOString().slice(0, 10);
  const studentIds = selectedHalaqah?.members.map(({ studentId }) => studentId) ?? [];
  const students = selectedHalaqah?.members.map(({ student }) => student) ?? [];

  const [intensiveEntries, intensiveHistory, ummiEntries, ummiHistory, legacyHistory] = period && selectedHalaqah
    ? await Promise.all([
        program === "TAHFIZH_INTENSIF"
          ? db.tahfizhIntensiveEntry.findMany({
              where: {
                semesterId: period.id,
                groupId: selectedHalaqah.id,
                weekStartDate: selectedWeekStart,
                studentId: { in: studentIds },
              },
              include: { tasmiScores: true },
              orderBy: { student: { fullName: "asc" } },
            })
          : Promise.resolve([]),
        program === "TAHFIZH_INTENSIF"
          ? db.tahfizhIntensiveEntry.findMany({
              where: { semesterId: period.id, groupId: selectedHalaqah.id },
              include: { tasmiScores: true, student: { select: { fullName: true } } },
              orderBy: [{ weekStartDate: "desc" }, { student: { fullName: "asc" } }, { type: "asc" }],
              take: 80,
            })
          : Promise.resolve([]),
        program === "TAHSIN_UMMI"
          ? db.ummiWeeklyEntry.findMany({
              where: {
                semesterId: period.id,
                groupId: selectedHalaqah.id,
                weekStartDate: selectedWeekStart,
                studentId: { in: studentIds },
              },
              orderBy: [{ student: { fullName: "asc" } }, { type: "asc" }],
            })
          : Promise.resolve([]),
        program === "TAHSIN_UMMI"
          ? db.ummiWeeklyEntry.findMany({
              where: { semesterId: period.id, groupId: selectedHalaqah.id },
              include: { student: { select: { fullName: true } } },
              orderBy: [{ weekStartDate: "desc" }, { student: { fullName: "asc" } }, { type: "asc" }],
              take: 80,
            })
          : Promise.resolve([]),
        studentIds.length > 0
          ? db.extraWeeklyEntry.findMany({
              where: {
                semesterId: period.id,
                program,
                studentId: { in: studentIds },
              },
              include: {
                student: { select: { fullName: true } },
                halaqah: { select: { name: true } },
              },
              orderBy: { weekStartDate: "desc" },
              take: 80,
            })
          : Promise.resolve([]),
      ])
    : [[], [], [], [], []];
  const selectedWeekEntries = program === "TAHFIZH_INTENSIF" ? intensiveEntries : ummiEntries;
  const submittedStudentCount = new Set(selectedWeekEntries.map((entry) => entry.studentId)).size;
  const weeklyProgress = students.length ? Math.round(submittedStudentCount / students.length * 100) : 0;
  const intensivePagesThisWeek = intensiveEntries.reduce((total, entry) =>
    total + (entry.type === "ZIYADAH" && !entry.isMurajaahWeek ? entry.pagesCompleted ?? 0 : 0), 0);
  const intensiveMurajaahCount = intensiveEntries.filter((entry) => entry.type === "MURAJAAH" || entry.isMurajaahWeek).length;
  const intensiveTasmiCount = intensiveEntries.filter((entry) => entry.type === "TASMI").length;
  const ummiLearningCount = ummiEntries.filter((entry) => entry.type === "LEARNING").length;
  const ummiExamCount = ummiEntries.filter((entry) => entry.type === "EXAM").length;

  return (
    <div className="space-y-5">
      <section className="hero extra-hero">
        <p className="eyebrow" style={{ color: "#a9e4dc" }}>{APP_CONFIG.name} · Program pekanan</p>
        <h1 className="serif" style={{ fontSize: "40px", maxWidth: "760px", marginTop: "12px" }}>Jurnal Ekstra</h1>
        <p className="row g8" style={{ marginTop: "18px", color: "#d7efe9" }}>
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          {period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
        </p>
      </section>

      <FloatingSummary
        title={`Ringkasan · ${extraPrograms.find(({ value }) => value === program)?.label ?? "Program Ekstra"}`}
        description={`${selectedHalaqah?.name ?? "Belum ada halaqah"} · Pekan ${weekStartDate}`}
        icon={ClipboardCheck}
        tone="violet"
        columns={3}
        items={[
          {
            label: "Santri terdaftar",
            value: students.length,
            note: selectedHalaqah?.teacher.displayName ?? "Muhaffizh belum ditentukan",
            icon: UsersRound,
            tone: "violet",
          },
          {
            label: "Santri tercatat",
            value: `${submittedStudentCount}/${students.length}`,
            note: "Santri dengan jurnal pekan ini",
            icon: ClipboardCheck,
            tone: "teal",
            progress: { value: weeklyProgress, label: `${weeklyProgress}% cakupan jurnal` },
          },
          {
            label: "Entri pekan ini",
            value: selectedWeekEntries.length,
            note: program === "TAHFIZH_INTENSIF" ? `${intensivePagesThisWeek} halaman ziyadah · ${intensiveMurajaahCount} murajaah · ${intensiveTasmiCount} tasmi'` : `${ummiLearningCount} pembelajaran · ${ummiExamCount} ujian`,
            icon: program === "TAHFIZH_INTENSIF" ? BookOpenCheck : BookOpen,
            tone: "amber",
          },
        ]}
      />

      <div className="extra-layout">
      <section className="panel-form overflow-hidden rounded-2xl border border-border bg-card">
        <SectionHeading icon={Sparkles} tone="violet" eyebrow={extraPrograms.find(({ value }) => value === program)?.label ?? "Program Ekstra"} title="Laporan perkembangan pekanan" />
        <div className="space-y-4 p-4 sm:p-6">
          {!period && <p className="text-sm text-muted-foreground">Belum ada semester aktif. Hubungi Admin untuk mengaktifkan periode.</p>}
          {period && (
            <>
            <nav aria-label="Pilih jenis program ekstra" className="tabs extra-tabs">
              {visiblePrograms.map((item) => (
                <Link
                  key={item.value}
                  href={`/ekstra?${new URLSearchParams({ program: item.value, week: weekStartDate })}`}
                  aria-current={program === item.value ? "page" : undefined}
                  className={`tab row g8 ${program === item.value ? "on" : ""}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <form action="/ekstra" method="get" className="grid gap-3 rounded-2xl border border-border bg-background/70 p-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <input type="hidden" name="program" value={program} />
              {program === "TAHFIZH_INTENSIF" ? (
                <label className="grid gap-1 text-sm font-semibold">Halaqah
                  <select name="halaqah" defaultValue={selectedHalaqah?.id ?? ""} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm" required>
                    {halaqahs.map((halaqah) => <option key={halaqah.id} value={halaqah.id}>{halaqah.name}</option>)}
                  </select>
                </label>
              ) : <input type="hidden" name="halaqah" value={selectedHalaqah?.id ?? ""} />}
              <label className="grid gap-1 text-sm font-semibold">Pekan
                <input type="week" name="week" defaultValue={(() => {
                  const thursday = new Date(selectedWeekStart);
                  thursday.setUTCDate(thursday.getUTCDate() + 3);
                  const jan4 = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
                  const monday = getWeekStart(jan4);
                  monday.setUTCDate(monday.getUTCDate() + 3);
                  const week = 1 + Math.round((thursday.getTime() - monday.getTime()) / (7 * 86400000));
                  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
                })()} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm" required />
              </label>
              <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold hover:bg-muted">Tampilkan</button>
              {selectedHalaqah && <p className="text-xs text-muted-foreground sm:col-span-4">
                Pekan {new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(selectedWeekStart)} – {new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(getWeekEnd(selectedWeekStart))}
                {" · "}{selectedHalaqah.teacher.displayName} · {selectedHalaqah.members.length} santri
              </p>}
            </form>
            </>
          )}

          {period && halaqahs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">Belum ada halaqah untuk program ini.</p>
              <p className="mt-1">Admin dapat mengatur halaqah, Muhaffizh, dan anggota melalui Dashboard → Master Data.</p>
            </div>
          )}
          {period && selectedHalaqah && program === "TAHFIZH_INTENSIF" && (
            <IntensiveForm
              key={`${selectedHalaqah.id}:${weekStartDate}`}
              groupId={selectedHalaqah.id}
              weekStartDate={weekStartDate}
              students={students}
              entries={intensiveEntries.map((entry) => ({
                id: entry.id,
                studentId: entry.studentId,
                type: entry.type,
                updatedAt: entry.updatedAt,
                pagesCompleted: entry.pagesCompleted,
                juzNumber: entry.juzNumber,
                fromPage: entry.fromPage,
                toPage: entry.toPage,
                isMurajaahWeek: entry.isMurajaahWeek,
                jadid: entry.jadid,
                qadim: entry.qadim,
                note: entry.note,
                tasmiScores: entry.tasmiScores,
              }))}
            />
          )}
          {period && selectedHalaqah && program === "TAHSIN_UMMI" && (
            <UmmiForm
              key={`${selectedHalaqah.id}:${weekStartDate}`}
              groupId={selectedHalaqah.id}
              halaqahs={halaqahs.map(({ id, name }) => ({ id, name }))}
              selectedHalaqahId={selectedHalaqah.id}
              weekStartDate={weekStartDate}
              students={students}
              entries={ummiEntries.map((entry) => ({
                id: entry.id,
                studentId: entry.studentId,
                type: entry.type,
                updatedAt: entry.updatedAt,
                stage: entry.stage,
                fromPage: entry.fromPage,
                toPage: entry.toPage,
                grade: entry.grade,
                note: entry.note,
              }))}
            />
          )}
        </div>
      </section>
      <aside className="col g16">
        <div className="card p24 col g16 tone-amber extra-target-card">
          <p className="eyebrow" style={{ color: "var(--t-ink)" }}>{program === "TAHFIZH_INTENSIF" ? "Target semester" : "Cakupan pekanan"}</p>
          <span className="ring" style={{ "--p": weeklyProgress, "--s": "132px" } as React.CSSProperties}><b className="stat-n tnum" style={{ fontSize: "30px" }}>{weeklyProgress}%</b></span>
          <div className="ta-c">
            <p className="stat-n tnum" style={{ fontSize: "26px" }}>
              {program === "TAHFIZH_INTENSIF" ? `${intensivePagesThisWeek}` : `${submittedStudentCount}`}
              <span className="muted t13 w6">{program === "TAHFIZH_INTENSIF" ? ` / ${APP_CONFIG.intensiveSemesterTargetPages} halaman` : ` / ${students.length} santri`}</span>
            </p>
            <p className="t12 muted" style={{ marginTop: "2px" }}>{program === "TAHFIZH_INTENSIF" ? "Halaman ziyadah pekan ini" : "Santri dengan jurnal pekan ini"}</p>
          </div>
          <div className="orn" style={{ width: "100%" }} />
          <div className="row between" style={{ width: "100%" }}>
            <span className="t13 muted">Kelengkapan input</span><span className="w8 tnum">{submittedStudentCount}/{students.length}</span>
          </div>
          <div className="bar lg" style={{ width: "100%" }}><i style={{ width: `${weeklyProgress}%` }} /></div>
        </div>
        <div className="alert tone-sky">
          <BookOpenCheck className="size-5" aria-hidden />
          <p className="t13">Santri dengan jurnal belum lengkap ditandai agar muhaffizh dapat menindaklanjuti sebelum pekan berakhir.</p>
        </div>
      </aside>
      </div>

      {period && selectedHalaqah && program === "TAHFIZH_INTENSIF" && intensiveHistory.length > 0 && (
        <details className="rounded-2xl border border-border bg-card shadow-sm">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-t-2xl bg-amber-100/80 px-4 font-bold dark:bg-amber-950/55 [&::-webkit-details-marker]:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/75 text-amber-800 dark:bg-amber-900/70 dark:text-amber-100"><BookOpenCheck className="size-5" aria-hidden /></span>
            <span className="flex-1">Riwayat Intensif dan Ujian Tasmi&apos;</span>
            <ChevronHistory />
          </summary>
          <ul className="divide-y divide-border border-t border-border px-4">
            {intensiveHistory.map((entry) => (
              <li key={entry.id} className="py-3 text-sm">
                <p className="font-semibold">{entry.weekStartDate.toISOString().slice(0, 10)} · {entry.student.fullName} · {entry.type}</p>
                <p className="text-muted-foreground">
                  {entry.type === "ZIYADAH" ? entry.isMurajaahWeek ? "Pekan Murajaah" : `${entry.pagesCompleted ?? 0} halaman${entry.juzNumber ? ` · Juz ${entry.juzNumber} hal ${entry.fromPage}–${entry.toPage}` : ""}` : ""}
                  {entry.type === "MURAJAAH" ? `Jadid ${entry.jadid ? "✓" : "—"} · Qadim ${entry.qadim ? "✓" : "—"}` : ""}
                  {entry.tasmiScores.length ? `Tasmi': ${entry.tasmiScores.map((score) => `Juz ${score.juzNumber} ${score.grade}`).join(" · ")}` : ""}
                  {entry.note ? ` · ${entry.note}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
      {period && selectedHalaqah && program === "TAHSIN_UMMI" && ummiHistory.length > 0 && (
        <details className="rounded-2xl border border-border bg-card shadow-sm">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-t-2xl bg-sky-100/80 px-4 font-bold dark:bg-sky-950/55 [&::-webkit-details-marker]:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/75 text-sky-800 dark:bg-sky-900/70 dark:text-sky-100"><BookOpen className="size-5" aria-hidden /></span>
            <span className="flex-1">Riwayat Tahsin UMMI</span>
            <ChevronHistory />
          </summary>
          <ul className="divide-y divide-border border-t border-border px-4">
            {ummiHistory.map((entry) => (
              <li key={entry.id} className="py-3 text-sm">
                <p className="font-semibold">{entry.weekStartDate.toISOString().slice(0, 10)} · {entry.student.fullName} · {entry.type === "LEARNING" ? "Pembelajaran" : "Ujian"}</p>
                <p className="text-muted-foreground">
                  {entry.stage} {entry.fromPage != null ? `· halaman ${entry.fromPage}–${entry.toPage}` : ""} · Nilai {entry.grade}{entry.note ? ` · ${entry.note}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
      {period && selectedHalaqah && legacyHistory.length > 0 && (
        <details className="rounded-2xl border border-dashed border-border bg-card shadow-sm">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-t-2xl bg-indigo-100/80 px-4 font-bold dark:bg-indigo-950/55 [&::-webkit-details-marker]:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/75 text-indigo-800 dark:bg-indigo-900/70 dark:text-indigo-100"><Archive className="size-5" aria-hidden /></span>
            <span className="flex-1">Arsip entri Ekstra format lama</span>
            <ChevronHistory />
          </summary>
          <ul className="divide-y divide-border border-t border-border px-4">
            {legacyHistory.map((entry) => (
              <li key={entry.id} className="py-3 text-sm">
                <p className="font-semibold">{entry.weekStartDate.toISOString().slice(0, 10)} · {entry.student.fullName} · {entry.halaqah.name}</p>
                <p className="text-muted-foreground">
                  {entry.program === "TAHFIZH_INTENSIF"
                    ? `${entry.pagesCompleted ?? 0}/${entry.targetPages ?? 0} halaman`
                    : `${entry.ummiLevel ?? "Level"} · halaman ${entry.fromPage ?? "—"}–${entry.toPage ?? "—"} · ${entry.fluencyGrade ?? "—"}`}
                  {entry.note ? ` · ${entry.note}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <BookOpenCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Catatan lama Tahap 5 tetap dipertahankan di database, terpisah dari format program baru.
      </p>
    </div>
  );
}

function ChevronHistory() {
  return <span aria-hidden className="text-muted-foreground">⌄</span>;
}
