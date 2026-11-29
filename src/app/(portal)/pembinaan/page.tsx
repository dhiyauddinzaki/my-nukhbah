import { notFound } from "next/navigation";
import { MosqueHeaderScene } from "@/components/mosque-header-scene";
import { BookOpen, BookOpenCheck, CalendarDays, ClipboardCheck, House, UsersRound } from "lucide-react";
import { FloatingSummary } from "@/components/ui/floating-summary";
import { SectionHeading } from "@/components/ui/section-heading";
import { APP_CONFIG } from "@/config/constants";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { DormJournalForm } from "@/features/dorm/journal-form";
import { TahfidzForm } from "@/features/tahfidz/tahfidz-form";
import { canAccess } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { db } from "@/lib/db";
import { z } from "zod";

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_CONFIG.timeZone }).format(new Date());
}

function isoWeekStart(value: string) {
  const match = /^(\d{4})-W(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) return null;
  const januaryFourth = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(januaryFourth);
  monday.setUTCDate(januaryFourth.getUTCDate() - ((januaryFourth.getUTCDay() + 6) % 7) + (week - 1) * 7);
  return monday;
}

export default async function PembinaanPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireProfile();
  if (!canAccess(profile.role, "pembinaan")) notFound();

  const { room: roomParam, halaqah: halaqahParam, date: dateParam, week: weekParam, frequency: frequencyParam } = await searchParams;
  const period = await getActiveSemester();
  const rooms = period
    ? await db.room.findMany({
        where: {
          semesterId: period.id,
          ...(profile.role === "MUSYRIF" ? { supervisorId: profile.id } : {}),
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  const halaqahs = period
    ? await db.halaqah.findMany({
        where: {
          semesterId: period.id,
          ...(profile.role === "MUSYRIF" ? { teacherId: profile.id } : {}),
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  const intensiveStudentIds = period
      ? (await db.extraStudentAssignment.findMany({
          where: { semesterId: period.id, program: "TAHFIZH_INTENSIF" },
          select: { studentId: true },
        })).map(({ studentId }) => studentId)
      : [];

  const requestedRoom = typeof roomParam === "string" && z.string().uuid().safeParse(roomParam).success ? roomParam : "";
  const selectedRoomId = rooms.some((r) => r.id === requestedRoom) ? requestedRoom : rooms[0]?.id ?? "";
  const requestedHalaqah = typeof halaqahParam === "string" && z.string().uuid().safeParse(halaqahParam).success ? halaqahParam : "";
  const selectedHalaqahId = halaqahs.some((halaqah) => halaqah.id === requestedHalaqah) ? requestedHalaqah : halaqahs[0]?.id ?? "";
  const rawDate = typeof dateParam === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIso();
  const selectedDate = period && rawDate >= period.startDate.toISOString().slice(0, 10) && rawDate <= period.endDate.toISOString().slice(0, 10)
    ? rawDate
    : period ? (todayIso() >= period.startDate.toISOString().slice(0, 10) && todayIso() <= period.endDate.toISOString().slice(0, 10) ? todayIso() : period.startDate.toISOString().slice(0, 10)) : rawDate;
  const selectedDateObject = new Date(selectedDate + "T00:00:00.000Z");
  const weekStart = new Date(selectedDateObject);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const requestedWeekStart = typeof weekParam === "string" ? isoWeekStart(weekParam) : null;
  const requestedWeekEnd = requestedWeekStart ? new Date(requestedWeekStart) : null;
  requestedWeekEnd?.setUTCDate(requestedWeekEnd.getUTCDate() + 6);
  const requestedWeekInPeriod = !period || !requestedWeekStart || !requestedWeekEnd
    || (requestedWeekEnd >= period.startDate && requestedWeekStart <= period.endDate);
  const selectedWeekStart = requestedWeekStart && requestedWeekInPeriod ? requestedWeekStart : weekStart;
  const selectedWeekStartDate = selectedWeekStart.toISOString().slice(0, 10);

  const students = period && selectedRoomId
    ? await db.enrollment.findMany({
        where: { semesterId: period.id, roomId: selectedRoomId },
        include: { student: { select: { id: true, nis: true, fullName: true } } },
        orderBy: { student: { fullName: "asc" } },
      })
    : [];

  const journal = period && selectedRoomId
    ? await db.dormJournal.findUnique({
        where: { semesterId_roomId_date: { semesterId: period.id, roomId: selectedRoomId, date: new Date(selectedDate + "T00:00:00.000Z") } },
          include: {
            dailyPresences: true,
            tahajjudAssessments: true,
            activityAttendances: true,
          },
      })
    : null;
  const weeklyReview = period && selectedRoomId
    ? await db.dormWeeklyReview.findUnique({
          where: {
            semesterId_roomId_weekStartDate: {
              semesterId: period.id,
              roomId: selectedRoomId,
              weekStartDate: new Date(selectedWeekStartDate + "T00:00:00.000Z"),
            },
          },
          include: { adabScores: true, violations: true, achievements: true },
        })
    : null;
  const halaqahStudents = period && selectedHalaqahId
    ? await db.enrollment.findMany({
        where: {
          semesterId: period.id,
          halaqahId: selectedHalaqahId,
          studentId: { notIn: intensiveStudentIds },
        },
        include: { student: { select: { id: true, nis: true, fullName: true } } },
        orderBy: { student: { fullName: "asc" } },
      })
    : [];
  const tahfidzEntries = period && selectedHalaqahId
    ? await db.tahfidzEntry.findMany({
        where: {
          semesterId: period.id,
          halaqahId: selectedHalaqahId,
          date: new Date(selectedWeekStartDate + "T00:00:00.000Z"),
        },
        include: { student: { select: { fullName: true } } },
        orderBy: [{ student: { fullName: "asc" } }, { type: "asc" }],
      })
    : [];
  const tahfidzHistory = period && selectedHalaqahId
    ? await db.tahfidzEntry.findMany({
        where: { semesterId: period.id, halaqahId: selectedHalaqahId },
        include: { student: { select: { fullName: true } } },
        orderBy: [{ date: "desc" }, { student: { fullName: "asc" } }, { type: "asc" }],
        take: 20,
      })
    : [];
  const submittedTahfidzStudents = new Set(tahfidzEntries.map((entry) => entry.studentId)).size;
  const dailyPresenceCount = journal?.dailyPresences.length ?? 0;
  const weeklyAdabCount = weeklyReview?.adabScores.length ?? 0;
  const dailyPresenceProgress = students.length ? Math.round(dailyPresenceCount / students.length * 100) : 0;
  const weeklyAdabProgress = students.length ? Math.round(weeklyAdabCount / students.length * 100) : 0;
  const tahfidzProgress = halaqahStudents.length ? Math.round(submittedTahfidzStudents / halaqahStudents.length * 100) : 0;

  return (
    <>
      <section className="mosque-panel relative isolate overflow-hidden rounded-3xl p-6 pb-16 text-white sm:p-10 sm:pb-20">
        <MosqueHeaderScene />
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.16em] text-teal-200">{APP_CONFIG.name}</p>
        <h1 className="max-w-[85%] text-3xl font-bold tracking-tight sm:text-5xl">Ruang Pembinaan</h1>
        <p className="mt-5 flex items-center gap-2 text-sm text-slate-100">
          <CalendarDays className="size-4 shrink-0" aria-hidden />{period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
        </p>
      </section>

      <FloatingSummary
        title="Ringkasan pengisian"
        description={`Harian ${selectedDate} · Pekan ${selectedWeekStartDate}`}
        icon={ClipboardCheck}
        tone="amber"
        columns={3}
        items={[
          {
            label: "Kehadiran kamar",
            value: `${dailyPresenceCount}/${students.length}`,
            note: "Catatan santri pada tanggal terpilih",
            icon: House,
            tone: "amber",
            progress: { value: dailyPresenceProgress, label: `${dailyPresenceProgress}% terisi` },
          },
          {
            label: "Penilaian adab",
            value: `${weeklyAdabCount}/${students.length}`,
            note: "Skor pekanan yang tersimpan",
            icon: ClipboardCheck,
            tone: "teal",
            progress: { value: weeklyAdabProgress, label: `${weeklyAdabProgress}% terisi` },
          },
          {
            label: "Jurnal Tahfizh",
            value: `${submittedTahfidzStudents}/${halaqahStudents.length}`,
            note: `${tahfidzEntries.length} entri pada halaqah terpilih`,
            icon: BookOpenCheck,
            tone: "indigo",
            progress: { value: tahfidzProgress, label: `${tahfidzProgress}% santri tercatat` },
          },
        ]}
      />

      <section className="mt-5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <SectionHeading icon={House} tone="amber" eyebrow="Asrama · pembinaan keseharian" title="Jurnal Asrama" />
        <div className="space-y-4 p-4 sm:p-6">

        {!period && <p className="mt-4 text-sm text-muted-foreground">Belum ada semester aktif. Hubungi Admin untuk mengaktifkan periode.</p>}
        {period && rooms.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            {profile.role === "MUSYRIF" ? "Anda belum ditugaskan ke kamar pada semester aktif." : "Belum ada kamar pada semester aktif."}
          </p>
        )}
        {period && rooms.length > 0 && (
          <DormJournalForm
            key={`${selectedRoomId}:${selectedDate}:${selectedWeekStartDate}`}
            rooms={rooms}
            selectedRoomId={selectedRoomId}
            selectedDate={selectedDate}
            minDate={period.startDate.toISOString().slice(0, 10)}
            maxDate={period.endDate.toISOString().slice(0, 10)}
            weekStartDate={selectedWeekStartDate}
            initialFrequency={frequencyParam === "weekly" ? "weekly" : "daily"}
            students={students.map((e) => e.student)}
            presenceRows={journal?.dailyPresences.map((row) => ({ ...row })) ?? []}
            tahajjudRows={journal?.tahajjudAssessments ?? []}
            activityRows={journal?.activityAttendances ?? []}
            adabRows={weeklyReview?.adabScores ?? []}
            violationRows={weeklyReview?.violations ?? []}
            achievementRows={weeklyReview?.achievements.map((row) => ({
              ...row,
              description: row.description ?? "",
            })) ?? []}
            photos={{
              tahajjud: !!journal?.tahajjudPhotoPath,
              pagi: !!journal?.pagiPhotoPath,
              sore: !!journal?.sorePhotoPath,
              malam: !!journal?.malamPhotoPath,
            }}
            submitted={{
              presence: !!journal?.presenceSubmittedAt,
              tahajjud: !!journal?.tahajjudSubmittedAt,
              pagi: !!journal?.pagiSubmittedAt,
              sore: !!journal?.soreSubmittedAt,
              malam: !!journal?.malamSubmittedAt,
              adab: !!weeklyReview?.adabSubmittedAt,
              violations: !!weeklyReview?.violationsSubmittedAt,
            }}
            submittedAt={{
              presence: journal?.presenceSubmittedAt ?? null,
              tahajjud: journal?.tahajjudSubmittedAt ?? null,
              pagi: journal?.pagiSubmittedAt ?? null,
              sore: journal?.soreSubmittedAt ?? null,
              malam: journal?.malamSubmittedAt ?? null,
              adab: weeklyReview?.adabSubmittedAt ?? null,
              violations: weeklyReview?.violationsSubmittedAt ?? null,
              achievements: weeklyReview?.achievementsSubmittedAt ?? null,
            }}
          />
        )}
        </div>
      </section>
      <section className="mt-5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <SectionHeading icon={BookOpen} tone="teal" eyebrow="Al-Quran · ziyadah & pemeliharaan hafalan" title="Jurnal Tahfizh" />
        <div className="space-y-4 p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">Catat posisi hafalan per juz dan halaman untuk setiap pekan.</p>
        {!period && <p className="mt-4 text-sm text-muted-foreground">Belum ada semester aktif.</p>}
        {period && halaqahs.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            {profile.role === "MUSYRIF" ? "Anda belum ditugaskan ke halaqah pada semester aktif." : "Belum ada halaqah pada semester aktif."}
          </p>
        )}
        {period && halaqahs.length > 0 && (
          <TahfidzForm
            key={`${selectedHalaqahId}:${selectedWeekStartDate}`}
            halaqahs={halaqahs}
            selectedHalaqahId={selectedHalaqahId}
            weekStartDate={selectedWeekStartDate}
            students={halaqahStudents.map((enrollment) => enrollment.student)}
            entries={tahfidzEntries.map((entry) => ({
              studentId: entry.studentId,
              type: entry.type,
              updatedAt: entry.updatedAt,
              lineCount: entry.lineCount,
              juzNumber: entry.juzNumber,
              fromPage: entry.fromPage,
              toPage: entry.toPage,
              fluencyGrade: entry.fluencyGrade,
              score: entry.score,
              note: entry.note,
            }))}
            history={tahfidzHistory.map((entry) => ({
              studentId: entry.studentId,
              type: entry.type,
              date: entry.date,
              updatedAt: entry.updatedAt,
              lineCount: entry.lineCount,
              juzNumber: entry.juzNumber,
              fromPage: entry.fromPage,
              toPage: entry.toPage,
              fluencyGrade: entry.fluencyGrade,
              score: entry.score,
              note: entry.note,
              student: entry.student,
            }))}
          />
        )}
        </div>
      </section>
    </>
  );
}
