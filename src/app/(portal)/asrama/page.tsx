import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Activity, AlertTriangle, Award, BookOpen, BookOpenCheck, CalendarDays, Camera, ChartNoAxesColumnIncreasing, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, House, ListChecks, Share2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { MosqueHeaderScene } from "@/components/mosque-header-scene";
import { APP_CONFIG } from "@/config/constants";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { canAccess } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { getSupabaseAdminClient } from "@/features/auth/supabase-admin";
import { adabCriteria } from "@/features/dorm/constants";
import { ReviewRefresh } from "@/features/dorm/review-refresh";
import { extraPrograms } from "@/features/extras/constants";
import { getIsoWeekValue, getWeekEnd, getWeekStart, parseIsoWeek } from "@/features/extras/week";
import { buildDailyAbsenceMessage, buildWeeklyDormRecapMessage, getWhatsAppShareUrl } from "@/features/whatsapp/messages";
import { db } from "@/lib/db";

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_CONFIG.timeZone }).format(new Date());
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function shiftDate(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function progressPercent(done: number, total: number) {
  return total ? Math.round(done / total * 100) : 0;
}

function ProgressBar({ value, color = "bg-teal-600" }: { value: number; color?: string }) {
  return (
    <div role="progressbar" aria-label={`${value}% lengkap`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2 overflow-hidden rounded-full bg-muted">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}

export default async function AsramaPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireProfile();
  if (!canAccess(profile.role, "asrama")) notFound();

  const params = await searchParams;
  const selectedView = typeof params.view === "string" ? params.view : "kelengkapan";
  const requestedRoomId = typeof params.room === "string" ? params.room : "";
  const period = await getActiveSemester();
  const today = new Date(`${todayIso()}T00:00:00.000Z`);
  const requestedDate = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
    ? new Date(`${params.date}T00:00:00.000Z`)
    : today;
  const dateIsValid = !Number.isNaN(requestedDate.getTime());
  const selectedDateValue = dateIsValid ? requestedDate.toISOString().slice(0, 10) : todayIso();
  const selectedDate = period
    ? selectedDateValue >= period.startDate.toISOString().slice(0, 10) && selectedDateValue <= period.endDate.toISOString().slice(0, 10)
      ? new Date(`${selectedDateValue}T00:00:00.000Z`)
      : today >= period.startDate && today <= period.endDate
        ? today
        : new Date(period.startDate)
    : new Date(`${selectedDateValue}T00:00:00.000Z`);
  const selectedDateText = selectedDate.toISOString().slice(0, 10);
  const dailyDate = new Date(`${selectedDateText}T00:00:00.000Z`);
  const thisWeek = getWeekStart(today);
  const requestedWeek = typeof params.week === "string" ? parseIsoWeek(params.week) : null;
  const weekCandidate = requestedWeek ?? getWeekStart(dailyDate);
  const selectedWeekStart = period
    ? getWeekEnd(weekCandidate) < period.startDate || weekCandidate > period.endDate
      ? getWeekStart(period.startDate)
      : weekCandidate
    : weekCandidate;
  const selectedWeekEnd = getWeekEnd(selectedWeekStart);
  const canSeeSensitiveRecaps = profile.role === "ADMIN" || profile.role === "KEPALA_ASRAMA";

  const [rooms, absenceRows, violations, allExtraAssignments] = period
    ? await Promise.all([
        db.room.findMany({
          where: {
            semesterId: period.id,
            ...(profile.role === "MUSYRIF" ? { supervisorId: profile.id } : {}),
          },
          include: {
            supervisor: { select: { displayName: true } },
            _count: { select: { enrollments: true } },
            enrollments: {
              include: { student: { select: { id: true, nis: true, fullName: true } } },
              orderBy: { student: { fullName: "asc" } },
            },
            dormJournals: {
              where: { date: dailyDate },
              select: {
                id: true,
                presenceSubmittedAt: true,
                tahajjudSubmittedAt: true,
                pagiSubmittedAt: true,
                soreSubmittedAt: true,
                malamSubmittedAt: true,
                tahajjudPhotoPath: true,
                pagiPhotoPath: true,
                sorePhotoPath: true,
                malamPhotoPath: true,
              },
            },
            weeklyReviews: {
              where: { weekStartDate: selectedWeekStart },
              select: {
                adabSubmittedAt: true,
                violationsSubmittedAt: true,
                achievementsSubmittedAt: true,
                _count: { select: { adabScores: true, achievements: true } },
              },
            },
          },
          orderBy: { name: "asc" },
        }),
        canSeeSensitiveRecaps
          ? db.dormDailyPresence.findMany({
              where: {
                status: { not: "H" },
                journal: { semesterId: period.id, date: dailyDate },
              },
              include: {
                student: {
                  select: {
                    id: true,
                    nis: true,
                    fullName: true,
                    enrollments: {
                      where: { semesterId: period.id },
                      select: { classroom: { select: { name: true } } },
                    },
                  },
                },
                journal: { include: { room: { select: { name: true } } } },
              },
              orderBy: [{ status: "asc" }, { student: { fullName: "asc" } }],
            })
          : Promise.resolve([]),
        canSeeSensitiveRecaps
          ? db.dormViolation.findMany({
              where: { review: { semesterId: period.id, weekStartDate: selectedWeekStart } },
              include: {
                student: { select: { id: true, nis: true, fullName: true } },
                review: { include: { room: { select: { name: true } } } },
              },
              orderBy: [{ student: { fullName: "asc" } }, { violationType: "asc" }],
            })
          : Promise.resolve([]),
        db.extraStudentAssignment.findMany({
          where: { semesterId: period.id, program: "TAHFIZH_INTENSIF" },
          select: { studentId: true },
        }),
      ])
    : [[], [], [], []];
  const intensiveStudentIds = allExtraAssignments.map(({ studentId }) => studentId);
  const selectedRoomId = rooms.some((room) => room.id === requestedRoomId)
    ? requestedRoomId
    : rooms[0]?.id ?? "";

  const [selectedRoomStudents, selectedDailyJournal, selectedWeeklyReview] = period && selectedRoomId && canSeeSensitiveRecaps
    ? await Promise.all([
        db.enrollment.findMany({
          where: { semesterId: period.id, roomId: selectedRoomId },
          include: { student: { select: { id: true, nis: true, fullName: true } } },
          orderBy: { student: { fullName: "asc" } },
        }),
        db.dormJournal.findUnique({
          where: {
            semesterId_roomId_date: {
              semesterId: period.id,
              roomId: selectedRoomId,
              date: dailyDate,
            },
          },
          include: {
            dailyPresences: { include: { student: { select: { id: true, fullName: true, nis: true } } } },
            tahajjudAssessments: { include: { student: { select: { id: true, fullName: true } } } },
            activityAttendances: { include: { student: { select: { id: true, fullName: true } } } },
          },
        }),
        db.dormWeeklyReview.findUnique({
          where: {
            semesterId_roomId_weekStartDate: {
              semesterId: period.id,
              roomId: selectedRoomId,
              weekStartDate: selectedWeekStart,
            },
          },
          include: {
            adabScores: { include: { student: { select: { id: true, fullName: true, nis: true } } } },
            violations: { include: { student: { select: { id: true, fullName: true, nis: true } } } },
            achievements: { include: { student: { select: { id: true, fullName: true, nis: true } } } },
          },
        }),
      ])
    : [[], null, null];

  const reviewPhotos = [
    { key: "tahajjud", label: "Tahajjud", path: selectedDailyJournal?.tahajjudPhotoPath },
    { key: "pagi", label: "Kerapian pagi", path: selectedDailyJournal?.pagiPhotoPath },
    { key: "sore", label: "Kerapian sore", path: selectedDailyJournal?.sorePhotoPath },
    { key: "malam", label: "Kerapian malam", path: selectedDailyJournal?.malamPhotoPath },
  ];
  const storage = canSeeSensitiveRecaps && reviewPhotos.some(({ path }) => path)
    ? getSupabaseAdminClient()
    : null;
  const signedReviewPhotos = await Promise.all(reviewPhotos.map(async ({ key, label, path }) => {
    if (!path) return { key, label, url: null, error: null };
    if (!storage) return { key, label, url: null, error: "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server." };
    const { data, error } = await storage.storage.from("mutabaah").createSignedUrl(path, 600);
    if (error) {
      console.error("Gagal membuat tautan aman foto jurnal Asrama:", error);
      return { key, label, url: null, error: "Foto tidak dapat dibuka. Periksa policy baca bucket mutabaah." };
    }
    return { key, label, url: data.signedUrl, error: null };
  }));

  const [regularHalaqahs, intensiveGroups, ummiGroups] = period
    ? await Promise.all([
        db.halaqah.findMany({
          where: {
            semesterId: period.id,
            ...(profile.role === "MUSYRIF" ? { teacherId: profile.id } : {}),
          },
          include: {
            teacher: { select: { displayName: true } },
            enrollments: {
              where: { studentId: { notIn: intensiveStudentIds } },
              select: { studentId: true, student: { select: { id: true, nis: true, fullName: true } } },
              orderBy: { student: { fullName: "asc" } },
            },
          },
          orderBy: { name: "asc" },
        }),
        db.extraHalaqah.findMany({
          where: {
            semesterId: period.id,
            program: "TAHFIZH_INTENSIF",
            ...(profile.role === "MUSYRIF" ? { teacherId: profile.id } : {}),
          },
          include: {
            _count: { select: { members: true } },
            members: {
              include: { student: { select: { id: true, nis: true, fullName: true } } },
              orderBy: { student: { fullName: "asc" } },
            },
            teacher: { select: { displayName: true } },
          },
          orderBy: { name: "asc" },
        }),
        db.extraHalaqah.findMany({
          where: {
            semesterId: period.id,
            program: "TAHSIN_UMMI",
            ...(profile.role === "MUSYRIF" ? { teacherId: profile.id } : {}),
          },
          include: { _count: { select: { members: true } }, members: { select: { studentId: true } }, teacher: { select: { displayName: true } } },
          orderBy: { name: "asc" },
        }),
      ])
    : [[], [], []];
  const regularGroupIds = regularHalaqahs.map(({ id }) => id);
  const intensiveGroupIds = intensiveGroups.map(({ id }) => id);
  const ummiGroupIds = ummiGroups.map(({ id }) => id);
  const intensiveRosterIds = intensiveGroups.flatMap((group) => group.members.map(({ studentId }) => studentId));
  const ummiRosterIds = ummiGroups.flatMap((group) => group.members.map(({ studentId }) => studentId));
  const [semesterPresenceJournals, semesterAdabReviews, semesterRegularEntries, semesterIntensiveEntries] = period
    ? await Promise.all([
        rooms.length
          ? db.dormJournal.findMany({
              where: {
                semesterId: period.id,
                roomId: { in: rooms.map(({ id }) => id) },
                date: { gte: period.startDate, lte: period.endDate },
                presenceSubmittedAt: { not: null },
              },
              select: {
                roomId: true,
                dailyPresences: { select: { studentId: true, status: true } },
              },
            })
          : Promise.resolve([]),
        rooms.length
          ? db.dormWeeklyReview.findMany({
              where: {
                semesterId: period.id,
                roomId: { in: rooms.map(({ id }) => id) },
                weekStartDate: { gte: getWeekStart(period.startDate), lte: period.endDate },
                adabSubmittedAt: { not: null },
              },
              select: {
                roomId: true,
                adabScores: {
                  select: {
                    studentId: true,
                    haqLinafsih: true,
                    haqLisyaikhih: true,
                    haqLizamilih: true,
                    haqLilMakan: true,
                    haqLilKitab: true,
                    haqLilIlm: true,
                  },
                },
              },
            })
          : Promise.resolve([]),
        regularGroupIds.length
          ? db.tahfidzEntry.findMany({
              where: {
                semesterId: period.id,
                date: { gte: period.startDate, lte: period.endDate },
                halaqahId: { in: regularGroupIds },
                studentId: { notIn: intensiveStudentIds },
              },
              select: { halaqahId: true, studentId: true, type: true, fromPage: true, toPage: true },
            })
          : Promise.resolve([]),
        intensiveGroupIds.length
          ? db.tahfizhIntensiveEntry.findMany({
              where: {
                semesterId: period.id,
                weekStartDate: { gte: getWeekStart(period.startDate), lte: period.endDate },
                groupId: { in: intensiveGroupIds },
              },
              select: { groupId: true, studentId: true, weekStartDate: true, type: true, pagesCompleted: true, isMurajaahWeek: true },
            })
          : Promise.resolve([]),
      ])
    : [[], [], [], []];
  const [regularEntries, intensiveEntries, ummiEntries] = period
    ? await Promise.all([
        regularGroupIds.length
          ? db.tahfidzEntry.findMany({
              where: {
                semesterId: period.id,
                date: selectedWeekStart,
                halaqahId: { in: regularGroupIds },
                studentId: { notIn: intensiveStudentIds },
              },
              select: { halaqahId: true, type: true },
            })
          : Promise.resolve([]),
        intensiveGroupIds.length
          ? db.tahfizhIntensiveEntry.findMany({
              where: {
                semesterId: period.id,
                weekStartDate: selectedWeekStart,
                groupId: { in: intensiveGroupIds },
                studentId: { in: intensiveRosterIds },
              },
              select: { groupId: true, type: true },
            })
          : Promise.resolve([]),
        ummiGroupIds.length
          ? db.ummiWeeklyEntry.findMany({
              where: {
                semesterId: period.id,
                weekStartDate: selectedWeekStart,
                groupId: { in: ummiGroupIds },
                studentId: { in: ummiRosterIds },
              },
              select: { groupId: true, type: true },
            })
          : Promise.resolve([]),
      ])
    : [[], [], []];

  type StudentRoomProgress = {
    present: number;
    inputCount: number;
    adabTotal: number;
    adabCount: number;
  };
  const roomProgress = new Map<string, Map<string, StudentRoomProgress>>(
    rooms.map((room) => [room.id, new Map<string, StudentRoomProgress>()]),
  );
  const getRoomStudentProgress = (roomId: string, studentId: string) => {
    const students = roomProgress.get(roomId);
    if (!students) return null;
    let stats = students.get(studentId);
    if (!stats) {
      stats = { present: 0, inputCount: 0, adabTotal: 0, adabCount: 0 };
      students.set(studentId, stats);
    }
    return stats;
  };
  for (const journal of semesterPresenceJournals) {
    for (const presence of journal.dailyPresences) {
      const stats = getRoomStudentProgress(journal.roomId, presence.studentId);
      if (!stats) continue;
      stats.inputCount += 1;
      if (presence.status === "H") stats.present += 1;
    }
  }
  for (const review of semesterAdabReviews) {
    for (const score of review.adabScores) {
      const stats = getRoomStudentProgress(review.roomId, score.studentId);
      if (!stats) continue;
      stats.adabTotal += score.haqLinafsih + score.haqLisyaikhih + score.haqLizamilih
        + score.haqLilMakan + score.haqLilKitab + score.haqLilIlm;
      stats.adabCount += 6;
    }
  }
  const regularSemesterProgress = new Map<string, { pages: number; murajaahCount: number }>();
  for (const entry of semesterRegularEntries) {
    const key = `${entry.halaqahId}:${entry.studentId}`;
    const stats = regularSemesterProgress.get(key) ?? { pages: 0, murajaahCount: 0 };
    if (entry.type === "ZIYADAH" && entry.fromPage !== null && entry.toPage !== null) {
      stats.pages += Math.max(0, entry.toPage - entry.fromPage + 1);
    }
    if (entry.type === "MURAJAAH") stats.murajaahCount += 1;
    regularSemesterProgress.set(key, stats);
  }
  const intensiveSemesterProgress = new Map<string, { pages: number; murajaahWeeks: Set<string> }>();
  for (const entry of semesterIntensiveEntries) {
    const key = `${entry.groupId}:${entry.studentId}`;
    const stats = intensiveSemesterProgress.get(key) ?? { pages: 0, murajaahWeeks: new Set<string>() };
    if (entry.type === "ZIYADAH" && entry.isMurajaahWeek) {
      stats.murajaahWeeks.add(entry.weekStartDate.toISOString().slice(0, 10));
    } else if (entry.type === "ZIYADAH") {
      stats.pages += entry.pagesCompleted ?? 0;
    } else if (entry.type === "MURAJAAH") {
      stats.murajaahWeeks.add(entry.weekStartDate.toISOString().slice(0, 10));
    }
    intensiveSemesterProgress.set(key, stats);
  }

  const reportRooms = rooms.filter((room) => room._count.enrollments > 0);
  const dailyDone = reportRooms.reduce((sum, room) => {
    const journal = room.dormJournals[0];
    return sum + (journal
      ? [journal.presenceSubmittedAt, journal.tahajjudSubmittedAt, journal.pagiSubmittedAt, journal.soreSubmittedAt, journal.malamSubmittedAt].filter(Boolean).length
      : 0);
  }, 0);
  const dailyTotal = reportRooms.length * 5;
  const dailyProgress = progressPercent(dailyDone, dailyTotal);
  const regularTotal = regularHalaqahs.reduce((sum, group) => sum + group.enrollments.length * 3, 0);
  const regularProgress = progressPercent(regularEntries.length, regularTotal);
  const intensiveTotal = intensiveGroups.reduce((sum, group) => sum + group._count.members * 3, 0);
  const intensiveProgress = progressPercent(intensiveEntries.length, intensiveTotal);
  const ummiTotal = ummiGroups.reduce((sum, group) => sum + group._count.members * 2, 0);
  const ummiProgress = progressPercent(ummiEntries.length, ummiTotal);
  const weeklyDone = regularEntries.length + intensiveEntries.length + ummiEntries.length;
  const weeklyTotal = regularTotal + intensiveTotal + ummiTotal;
  const weeklyProgress = progressPercent(weeklyDone, weeklyTotal);
  const dailyNotifications = reportRooms
    .map((room) => {
      const journal = room.dormJournals[0];
      const missing: string[] = [];
      if (!journal?.presenceSubmittedAt) missing.push("Daftar hadir");
      if (!journal?.tahajjudSubmittedAt) missing.push("Tahajjud + foto");
      else if (!journal.tahajjudPhotoPath) missing.push("Foto Tahajjud");
      if (!journal?.pagiSubmittedAt) missing.push("Pendampingan pagi + foto");
      else if (!journal.pagiPhotoPath) missing.push("Foto kerapian pagi");
      if (!journal?.soreSubmittedAt) missing.push("Pendampingan sore + foto");
      else if (!journal.sorePhotoPath) missing.push("Foto kerapian sore");
      if (!journal?.malamSubmittedAt) missing.push("Pendampingan malam + foto");
      else if (!journal.malamPhotoPath) missing.push("Foto kerapian malam");
      return { id: room.id, name: room.name, missing };
    })
    .filter((room) => room.missing.length > 0);
  const weeklyNotifications = reportRooms
    .map((room) => {
      const review = room.weeklyReviews[0];
      const missing: string[] = [];
      const scoredStudents = review?._count.adabScores ?? 0;
      if (!review?.adabSubmittedAt) missing.push(`Kirim Huquq Sittah (${scoredStudents}/${room._count.enrollments} santri)`);
      else if (scoredStudents < room._count.enrollments) missing.push(`Lengkapi Huquq Sittah (${scoredStudents}/${room._count.enrollments} santri)`);
      if (!review?.violationsSubmittedAt) missing.push("Pemeriksaan pelanggaran");
      if (!review?.achievementsSubmittedAt) missing.push("Pemeriksaan prestasi");
      return { id: room.id, name: room.name, missing };
    })
    .filter((room) => room.missing.length > 0);
  const missingDailyItems = dailyNotifications.reduce((count, room) => count + room.missing.length, 0);
  const missingWeeklyItems = weeklyNotifications.reduce((count, room) => count + room.missing.length, 0);
  const allReportsComplete = reportRooms.length > 0 && missingDailyItems + missingWeeklyItems === 0;
  const weeklyAdabCompleteRooms = reportRooms.filter((room) => {
    const review = room.weeklyReviews[0];
    return !!review?.adabSubmittedAt && review._count.adabScores >= room._count.enrollments;
  });
  const weeklyViolationReviewedRooms = reportRooms.filter((room) => !!room.weeklyReviews[0]?.violationsSubmittedAt);
  const weeklyAchievementReviewedRooms = reportRooms.filter((room) => !!room.weeklyReviews[0]?.achievementsSubmittedAt);
  const weeklyAchievementCount = reportRooms.reduce((total, room) => {
    const review = room.weeklyReviews[0];
    return total + (review?.achievementsSubmittedAt ? review._count.achievements : 0);
  }, 0);
  const weeklyViolationOccurrences = violations.reduce((total, violation) => total + violation.repetitions, 0);
  const weeklyViolationPoints = violations.reduce((total, violation) => total + violation.repetitions * violation.pointsPerOccurrence, 0);
  const weeklyShareUrl = getWhatsAppShareUrl(buildWeeklyDormRecapMessage({
    pesantrenName: APP_CONFIG.pesantrenName,
    weekStart: formatDate(selectedWeekStart),
    weekEnd: formatDate(selectedWeekEnd),
    roomCount: reportRooms.length,
    adabComplete: weeklyAdabCompleteRooms.length,
    violationsReviewed: weeklyViolationReviewedRooms.length,
    achievementsReviewed: weeklyAchievementReviewedRooms.length,
    achievementCount: weeklyAchievementCount,
    violationOccurrences: weeklyViolationOccurrences,
    violationPoints: weeklyViolationPoints,
    missingAdabRooms: reportRooms.filter((room) => {
      const review = room.weeklyReviews[0];
      return !review?.adabSubmittedAt || review._count.adabScores < room._count.enrollments;
    }).map((room) => room.name),
    missingViolationRooms: reportRooms.filter((room) => !room.weeklyReviews[0]?.violationsSubmittedAt).map((room) => room.name),
    missingAchievementRooms: reportRooms.filter((room) => !room.weeklyReviews[0]?.achievementsSubmittedAt).map((room) => room.name),
  }));
  const dailyAbsenceShareEntries = absenceRows.flatMap((entry) => {
    if (entry.status === "H") return [];
    const classroomName = entry.student.enrollments[0]?.classroom?.name ?? "Kelas belum ditentukan";
    return [{
      name: entry.student.fullName,
      room: classroomName,
      status: entry.status,
    }];
  });
  const dailyAbsenceShareUrl = dailyAbsenceShareEntries.length > 0
    ? getWhatsAppShareUrl(buildDailyAbsenceMessage({
        pesantrenName: APP_CONFIG.pesantrenName,
        date: formatDate(selectedDate),
        entries: dailyAbsenceShareEntries,
      }))
    : null;

  const linkForDate = (date: Date, view = selectedView) => `/asrama?${new URLSearchParams({
    date: date.toISOString().slice(0, 10),
    week: getIsoWeekValue(getWeekStart(date)),
    view,
  })}`;
  const linkForWeek = (week: Date) => `/asrama?${new URLSearchParams({
    date: selectedDateText,
    week: getIsoWeekValue(week),
    view: selectedView,
  })}`;

  return (
    <div className="space-y-5">
      <div className="relative">
        <section className="mosque-panel relative isolate overflow-hidden rounded-3xl px-6 pb-20 pt-6 text-white sm:px-10 sm:pb-24 sm:pt-10">
          <MosqueHeaderScene />
          <p className="mb-4 text-xs font-semibold uppercase tracking-[.16em] text-teal-200">{APP_CONFIG.name}</p>
          <h1 className="max-w-[85%] text-3xl font-bold tracking-tight sm:text-5xl">Rekap Asrama</h1>
          <p className="mt-5 flex items-center gap-2 text-sm text-slate-100">
            <CalendarDays className="size-4 shrink-0" aria-hidden />{period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
          </p>
        </section>

      <section className="relative z-10 mx-auto -mt-12 grid w-[calc(100%_-_2rem)] max-w-5xl items-center gap-4 rounded-2xl border-2 border-teal-200/80 bg-card/95 p-4 shadow-xl ring-1 ring-teal-900/10 backdrop-blur dark:border-teal-900/80 sm:-mt-14 sm:grid-cols-[auto_1fr_auto] sm:p-5">
        <div role="img" aria-label={`Diagram lingkaran keterisian hari ini: ${dailyDone} dari ${dailyTotal} laporan, ${dailyProgress}%`} className="relative flex size-28 items-center justify-center rounded-full"
          style={{ background: `conic-gradient(#0f766e ${dailyProgress * 3.6}deg, hsl(var(--muted)) 0deg)` }}>
          <div className="flex size-20 flex-col items-center justify-center rounded-full bg-card text-center">
            <span className="text-2xl font-extrabold tabular-nums">{dailyProgress}%</span>
            <span className="text-[10px] font-semibold text-muted-foreground">Terisi hari ini</span>
          </div>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[.14em] text-primary"><Activity className="size-4" aria-hidden />Keterisian hari ini</p>
          <h2 className="mt-1 text-lg font-bold">Jurnal kegiatan asrama</h2>
          <p className="mt-1 text-sm text-muted-foreground">{dailyDone} dari {dailyTotal} laporan tersimpan · {rooms.length} kamar dalam cakupan.</p>
          <ProgressBar value={dailyProgress} />
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button asChild variant="outline" className="size-10 px-0"><Link href={linkForDate(shiftDate(selectedDate, -1))} aria-label="Hari sebelumnya" title="Hari sebelumnya"><ChevronLeft className="size-4" aria-hidden /></Link></Button>
          <Button asChild variant="outline"><Link href={linkForDate(today, "kelengkapan")}>Hari ini</Link></Button>
          <Button asChild variant="outline" className="size-10 px-0"><Link href={linkForDate(shiftDate(selectedDate, 1))} aria-label="Hari berikutnya" title="Hari berikutnya"><ChevronRight className="size-4" aria-hidden /></Link></Button>
        </div>
      </section>
      </div>

      {period && canSeeSensitiveRecaps && (
        <section aria-live="polite" className="rounded-2xl border border-amber-900/10 bg-gradient-to-br from-amber-50 via-card to-card p-4 shadow-sm dark:from-amber-950/20 sm:p-5">
          <SectionHeading
            icon={ClipboardCheck}
            tone={missingDailyItems + missingWeeklyItems > 0 ? "amber" : "emerald"}
            eyebrow="Catatan untuk Kepala Asrama"
            title={missingDailyItems + missingWeeklyItems > 0
              ? `${missingDailyItems + missingWeeklyItems} isian masih ditunggu`
              : allReportsComplete ? "Laporan kamar sudah lengkap" : "Belum ada kamar untuk dipantau"}
            description={`Harian ${formatDate(selectedDate)} · Pekan ${formatDate(selectedWeekStart)}–${formatDate(selectedWeekEnd)}`}
          >
            {reportRooms.length > 0 && (
              <Button asChild variant="outline" className="min-h-9 px-3 text-xs">
                <a href={weeklyShareUrl} target="_blank" rel="noopener noreferrer">
                  <Share2 className="size-4" aria-hidden />Ringkasan ke Mudir
                </a>
              </Button>
            )}
            <ReviewRefresh />
          </SectionHeading>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {[
              {
                key: "daily",
                title: `Harian · ${formatDate(selectedDate)}`,
                icon: CalendarDays,
                rooms: dailyNotifications,
                missing: missingDailyItems,
                completeText: "Semua laporan harian sudah masuk. Kamar-kamar terpantau lengkap.",
              },
              {
                key: "weekly",
                title: `Pekanan · ${formatDate(selectedWeekStart)}–${formatDate(selectedWeekEnd)}`,
                icon: CheckCircle2,
                rooms: weeklyNotifications,
                missing: missingWeeklyItems,
                completeText: "Huquq Sittah, pemeriksaan pelanggaran, dan status prestasi sudah ditinjau.",
              },
            ].map((group) => {
              const Icon = group.icon;
              return (
              <section key={group.key} className="rounded-xl border border-border/80 bg-card/90 p-3 sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-bold"><Icon className="size-4 text-amber-700 dark:text-amber-300" aria-hidden />{group.title}</h3>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${group.missing ? "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-100"}`}>
                    {group.missing ? `${group.missing} belum lengkap` : reportRooms.length ? "Lengkap" : "—"}
                  </span>
                </div>
                {group.rooms.length === 0 ? (
                  <p className={`rounded-lg px-3 py-2 text-sm ${reportRooms.length ? "bg-emerald-50/70 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100" : "bg-muted/50 text-muted-foreground"}`}>
                    {reportRooms.length ? group.completeText : "Belum ada kamar berpenghuni pada semester ini."}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {group.rooms.map((room) => {
                      const href = `/asrama?${new URLSearchParams({
                        room: room.id,
                        date: selectedDateText,
                        week: getIsoWeekValue(selectedWeekStart),
                        view: "kelengkapan",
                      })}#rincian-input`;
                      return (
                        <li key={room.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-900/10 bg-amber-50/50 px-3 py-2 dark:bg-amber-950/15">
                          <div className="min-w-0">
                            <p className="text-sm font-bold">{room.name}</p>
                            <p className="text-xs leading-relaxed text-muted-foreground">{room.missing.join(" · ")}</p>
                          </div>
                          <Link href={href} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-bold text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-950/50">
                            Periksa kamar<ChevronRight className="size-4" aria-hidden />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              );
            })}
          </div>
        </section>
      )}

      {!period && <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">Belum ada semester aktif.</p>}

      {period && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <SectionHeading
            icon={House}
            tone="amber"
            eyebrow={`Harian · ${formatDate(selectedDate)}`}
            title="Kelengkapan Jurnal Asrama"
          >
            <form action="/asrama" method="get" className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="view" value={selectedView} />
              <label className="grid gap-1 text-xs font-semibold">Pilih tanggal
                <input type="date" name="date" defaultValue={selectedDateText}
                  min={period.startDate.toISOString().slice(0, 10)} max={period.endDate.toISOString().slice(0, 10)}
                  className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm" />
              </label>
              <Button type="submit" variant="outline">Tampilkan</Button>
            </form>
          </SectionHeading>
          {rooms.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada kamar dalam cakupan akses.</p> : (
            <ul className="grid gap-3 md:grid-cols-2">
              {rooms.map((room) => {
                const journal = room.dormJournals[0];
                const done = journal
                  ? [journal.presenceSubmittedAt, journal.tahajjudSubmittedAt, journal.pagiSubmittedAt, journal.soreSubmittedAt, journal.malamSubmittedAt].filter(Boolean).length
                  : 0;
                const percent = progressPercent(done, 5);
                return (
                  <li key={room.id} className="space-y-2 rounded-xl border border-border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{room.name}</p>
                        <p className="text-xs text-muted-foreground">{room.supervisor?.displayName ?? "Belum ada Murabbi"} · {room._count.enrollments} santri</p>
                      </div>
                      <span className="text-sm font-bold tabular-nums">{done}/5 · {percent}%</span>
                    </div>
                    <ProgressBar value={percent} color={percent === 100 ? "bg-emerald-600" : "bg-amber-500"} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {period && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <SectionHeading
            icon={BookOpenCheck}
            tone="teal"
            eyebrow={`Pekan · ${formatDate(selectedWeekStart)} – ${formatDate(selectedWeekEnd)}`}
            title="Progress Pekanan"
          >
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><Link href={linkForWeek(shiftDate(selectedWeekStart, -7))}><ChevronLeft className="size-4" aria-hidden />Pekan sebelumnya</Link></Button>
              <Button asChild variant="outline"><Link href={linkForWeek(thisWeek)}>Pekan ini</Link></Button>
              <Button asChild variant="outline"><Link href={linkForWeek(shiftDate(selectedWeekStart, 7))}>Pekan berikutnya<ChevronRight className="size-4" aria-hidden /></Link></Button>
            </div>
          </SectionHeading>
          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-100"><BookOpenCheck className="size-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">Kelengkapan Jurnal Tahfizh</h3>
                <p className="text-xs text-muted-foreground">Ziyadah · Murajaah · Juziyyah untuk anggota halaqah reguler</p>
              </div>
              <span className="text-sm font-bold tabular-nums">{regularEntries.length}/{regularTotal} · {regularProgress}%</span>
            </div>
            <div className="mt-3"><ProgressBar value={regularProgress} /></div>
            {regularHalaqahs.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Belum ada halaqah reguler dalam cakupan.</p>}
          </div>

          <div className="rounded-xl border border-amber-900/10 bg-amber-50/30 p-4 dark:bg-amber-950/10">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100"><Sparkles className="size-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">Progress Ekstra</h3>
                <p className="text-xs text-muted-foreground">Tahfizh Intensif Nukhbatul Huffazh · Tahsin UMMI</p>
              </div>
              <span className="text-sm font-bold tabular-nums">{intensiveEntries.length + ummiEntries.length}/{intensiveTotal + ummiTotal} · {progressPercent(intensiveEntries.length + ummiEntries.length, intensiveTotal + ummiTotal)}%</span>
            </div>
            <div className="mt-3 space-y-3">
              <ProgressBar value={progressPercent(intensiveEntries.length + ummiEntries.length, intensiveTotal + ummiTotal)} color="bg-amber-600" />
              {extraPrograms.map((program) => {
                const groups = program.value === "TAHFIZH_INTENSIF" ? intensiveGroups : ummiGroups;
                const entries = program.value === "TAHFIZH_INTENSIF" ? intensiveEntries : ummiEntries;
                const total = program.value === "TAHFIZH_INTENSIF" ? intensiveTotal : ummiTotal;
                const done = entries.length;
                const percent = progressPercent(done, total);
                return (
                  <div key={program.value} className="flex flex-wrap items-center gap-2 border-t border-amber-900/10 pt-2 text-sm">
                    <span className="min-w-0 flex-1 font-semibold">{program.label}</span>
                    <span className="text-xs text-muted-foreground">{groups.length} halaqah</span>
                    <span className="font-bold tabular-nums">{done}/{total} · {percent}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {period && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <SectionHeading
            icon={ChartNoAxesColumnIncreasing}
            tone="violet"
            title="Akumulasi perkembangan semester"
            description={`Data tersimpan selama ${semesterLabel[period.name]} · target ziyadah ${APP_CONFIG.intensiveSemesterTargetPages} halaman.`}
          />

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="space-y-3 rounded-xl border border-teal-900/10 bg-teal-50/30 p-3 dark:bg-teal-950/10 sm:p-4">
              <SectionHeading as="h3" icon={BookOpen} tone="teal" title="Halaqah Tahfizh reguler" />
              {regularHalaqahs.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada halaqah reguler dalam cakupan.</p>
              ) : regularHalaqahs.map((group) => (
                <div key={group.id} className="rounded-lg border border-border bg-card p-3">
                  <p className="mb-2 text-sm font-bold">{group.name}</p>
                  {group.enrollments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Belum ada santri.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {group.enrollments.map(({ student }) => {
                        const stats = regularSemesterProgress.get(`${group.id}:${student.id}`)
                          ?? { pages: 0, murajaahCount: 0 };
                        return (
                          <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                            <span className="min-w-0 flex-1 truncate font-medium">{student.fullName}</span>
                            <span className="shrink-0 text-right tabular-nums">
                              <strong>{stats.pages}/{APP_CONFIG.intensiveSemesterTargetPages}</strong>
                              <span className="text-xs text-muted-foreground"> · {stats.murajaahCount}x murajaah</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </section>

            <section className="space-y-3 rounded-xl border border-amber-900/10 bg-amber-50/30 p-3 dark:bg-amber-950/10 sm:p-4">
              <SectionHeading as="h3" icon={Sparkles} tone="amber" title="Tahfizh Intensif Nukhbatul Huffazh" />
              {intensiveGroups.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada halaqah intensif dalam cakupan.</p>
              ) : intensiveGroups.map((group) => (
                <div key={group.id} className="rounded-lg border border-border bg-card p-3">
                  <p className="mb-2 text-sm font-bold">{group.name}</p>
                  {group.members.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Belum ada santri.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {group.members.map(({ studentId, student }) => {
                        const stats = intensiveSemesterProgress.get(`${group.id}:${studentId}`)
                          ?? { pages: 0, murajaahWeeks: new Set<string>() };
                        return (
                          <li key={studentId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                            <span className="min-w-0 flex-1 truncate font-medium">{student.fullName}</span>
                            <span className="shrink-0 text-right tabular-nums">
                              <strong>{stats.pages}/{APP_CONFIG.intensiveSemesterTargetPages}</strong>
                              <span className="text-xs text-muted-foreground"> · {stats.murajaahWeeks.size}x murajaah</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </section>

            <section className="space-y-3 rounded-xl border border-sky-900/10 bg-sky-50/30 p-3 dark:bg-sky-950/10 xl:col-span-2 sm:p-4">
              <SectionHeading
                as="h3"
                icon={House}
                tone="sky"
                title="Kamar asrama"
                description="Kehadiran: hadir / jumlah input · Adab: rata-rata Huquq Sittah dari 6 hak."
              />
              {rooms.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada kamar dalam cakupan.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {rooms.map((room) => (
                    <div key={room.id} className="rounded-lg border border-border bg-card p-3">
                      <p className="mb-2 text-sm font-bold">{room.name}</p>
                      {room.enrollments.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Belum ada santri.</p>
                      ) : (
                        <ul className="divide-y divide-border">
                          {room.enrollments.map(({ student }) => {
                            const stats = roomProgress.get(room.id)?.get(student.id);
                            const adabAverage = stats?.adabCount
                              ? Number((stats.adabTotal / stats.adabCount).toFixed(1))
                              : null;
                            return (
                              <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                                <span className="min-w-0 flex-1 truncate font-medium">{student.fullName}</span>
                                <span className="shrink-0 text-right tabular-nums">
                                  <strong>{stats?.present ?? 0}/{stats?.inputCount ?? 0}</strong>
                                  <span className="text-xs text-muted-foreground"> · </span>
                                  <strong>{adabAverage ?? "—"}/10</strong>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </section>
      )}

      {period && canSeeSensitiveRecaps && (
        <section id="rincian-input" className="space-y-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <SectionHeading
            icon={ClipboardCheck}
            tone="sky"
            eyebrow="Pemeriksaan · Admin & Kepala Asrama"
            title="Rincian hasil input"
            description="Pilih kamar, tanggal, dan pekan untuk melihat data yang sudah dikirim."
          />

          <form action="/asrama" method="get" className="grid gap-3 rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
            <input type="hidden" name="view" value={selectedView} />
            <label className="grid gap-1 text-sm font-semibold">Kamar
              <select name="room" defaultValue={selectedRoomId} className="min-h-11 rounded-xl border border-border bg-background px-3" required>
                {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Tanggal harian
              <input type="date" name="date" defaultValue={selectedDateText} min={period.startDate.toISOString().slice(0, 10)} max={period.endDate.toISOString().slice(0, 10)} className="min-h-11 rounded-xl border border-border bg-background px-3" required />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Pekan penilaian
              <input type="week" name="week" defaultValue={getIsoWeekValue(selectedWeekStart)} className="min-h-11 rounded-xl border border-border bg-background px-3" required />
            </label>
            <Button type="submit" variant="outline">Tampilkan rincian</Button>
          </form>

          <section className="space-y-4 rounded-xl border border-sky-900/10 bg-sky-50/20 p-3 dark:bg-sky-950/10 sm:p-4">
            <SectionHeading
              as="h3"
              icon={House}
              tone="sky"
              title={`Jurnal harian · ${rooms.find((room) => room.id === selectedRoomId)?.name ?? "Kamar"}`}
              description={`${formatDate(selectedDate)} · laporan dan foto yang telah disimpan`}
            >
              <span className="text-xs text-muted-foreground">
                {selectedDailyJournal?.updatedAt
                  ? `Terakhir diperbarui ${new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: APP_CONFIG.timeZone }).format(selectedDailyJournal.updatedAt)}`
                  : "Belum ada laporan untuk tanggal ini"}
              </span>
            </SectionHeading>

            {selectedRoomStudents.length === 0 ? (
              <p className="rounded-lg bg-card p-3 text-sm text-muted-foreground">Belum ada santri di kamar ini.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="px-3 py-3">Santri</th><th className="px-3 py-3">Kehadiran</th><th className="px-3 py-3">Tahajjud</th><th className="px-3 py-3">Pagi</th><th className="px-3 py-3">Sore</th><th className="px-3 py-3">Malam</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {selectedRoomStudents.map(({ student }) => {
                      const presence = selectedDailyJournal?.dailyPresences.find((row) => row.studentId === student.id);
                      const tahajjud = selectedDailyJournal?.tahajjudAssessments.find((row) => row.studentId === student.id);
                      const activityValue = (activity: "PAGI" | "SORE" | "MALAM") => selectedDailyJournal?.activityAttendances.find((row) => row.studentId === student.id && row.activity === activity)?.status ?? "—";
                      return (
                        <tr key={student.id}>
                          <td className="px-3 py-3"><p className="font-semibold">{student.fullName}</p><p className="text-xs text-muted-foreground">{student.nis}</p></td>
                          <td className="px-3 py-3">
                            {presence ? <span className="font-semibold">[{presence.status}] {presence.status === "H" ? "Hadir" : presence.status === "S" ? "Sakit" : presence.status === "I" ? "Izin" : "Alpa"}</span> : <span className="text-muted-foreground">Belum diisi</span>}
                            {presence?.note && <p className="max-w-40 text-xs text-muted-foreground">{presence.note}</p>}
                          </td>
                          <td className="px-3 py-3">{tahajjud ? tahajjud.completed ? "Ya" : "Tidak" : "—"}</td>
                          <td className="px-3 py-3">{activityValue("PAGI")}</td>
                          <td className="px-3 py-3">{activityValue("SORE")}</td>
                          <td className="px-3 py-3">{activityValue("MALAM")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {signedReviewPhotos.map(({ key, label, url, error }) => {
                const submittedAt = key === "tahajjud" ? selectedDailyJournal?.tahajjudSubmittedAt
                  : key === "pagi" ? selectedDailyJournal?.pagiSubmittedAt
                    : key === "sore" ? selectedDailyJournal?.soreSubmittedAt
                      : selectedDailyJournal?.malamSubmittedAt;
                return (
                  <article key={key} className="overflow-hidden rounded-xl border border-border bg-card">
                    <div className="flex items-center gap-2 border-b border-border p-3">
                      <Camera className="size-4 text-sky-700" aria-hidden />
                      <div><p className="text-sm font-bold">{label}</p><p className="text-xs text-muted-foreground">{submittedAt ? new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: APP_CONFIG.timeZone }).format(submittedAt) : "Belum dikirim"}</p></div>
                    </div>
                    {url
                      ? <Image src={url} alt={`Foto ${label}`} width={640} height={480} unoptimized className="aspect-[4/3] w-full object-cover" />
                      : <p className="p-3 text-xs text-muted-foreground">{error ?? "Belum ada foto pada laporan ini."}</p>}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-amber-900/10 bg-amber-50/20 p-3 dark:bg-amber-950/10 sm:p-4">
            <SectionHeading
              as="h3"
              icon={CheckCircle2}
              tone="amber"
              title={`Jurnal pekanan · ${rooms.find((room) => room.id === selectedRoomId)?.name ?? "Kamar"}`}
              description={`${formatDate(selectedWeekStart)} – ${formatDate(selectedWeekEnd)}`}
            />
            {!selectedWeeklyReview ? (
              <p className="rounded-lg bg-card p-3 text-sm text-muted-foreground">Belum ada input pekanan untuk kamar dan pekan ini.</p>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Huquq Sittah {selectedWeeklyReview.adabSubmittedAt ? `· tersimpan ${new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: APP_CONFIG.timeZone }).format(selectedWeeklyReview.adabSubmittedAt)}` : "· belum dikirim"}
                  {" · "}
                  Pelanggaran {selectedWeeklyReview.violationsSubmittedAt ? `· tersimpan ${new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: APP_CONFIG.timeZone }).format(selectedWeeklyReview.violationsSubmittedAt)}` : "· belum dikirim"}
                  {" · "}
                  Prestasi {selectedWeeklyReview.achievementsSubmittedAt ? "· sudah diperiksa" : "· belum diperiksa"}
                </p>
                <div>
                  <h4 className="mb-2 text-sm font-bold">Nilai Huquq Sittah</h4>
                  {selectedWeeklyReview.adabScores.length === 0
                    ? <p className="rounded-lg bg-card p-3 text-sm text-muted-foreground">Belum ada nilai adab tersimpan.</p>
                    : <div className="grid gap-3 md:grid-cols-2">
                      {selectedWeeklyReview.adabScores.map((score) => (
                        <article key={score.studentId} className="rounded-lg border border-border bg-card p-3">
                          <p className="mb-2 font-semibold">{score.student.fullName} <span className="text-xs font-normal text-muted-foreground">· {score.student.nis}</span></p>
                          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                            {adabCriteria.map(({ key, label }) => {
                              const note = {
                                haqLinafsih: score.haqLinafsihNote,
                                haqLisyaikhih: score.haqLisyaikhihNote,
                                haqLizamilih: score.haqLizamilihNote,
                                haqLilMakan: score.haqLilMakanNote,
                                haqLilKitab: score.haqLilKitabNote,
                                haqLilIlm: score.haqLilIlmNote,
                              }[key];
                              return <div key={key}><dt className="text-muted-foreground">{label}</dt><dd className="font-bold">{score[key]}/10{note && <span className="block font-normal text-muted-foreground">{note}</span>}</dd></div>;
                            })}
                          </dl>
                        </article>
                      ))}
                    </div>}
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <h4 className="mb-2 text-sm font-bold">Prestasi & apresiasi</h4>
                    {selectedWeeklyReview.achievements.length === 0
                      ? <p className="rounded-lg bg-card p-3 text-sm text-muted-foreground">Belum ada prestasi yang dicatat.</p>
                      : <ul className="space-y-2">{selectedWeeklyReview.achievements.map((item) => <li key={item.id} className="rounded-lg border border-border bg-card p-3"><p className="font-semibold">{item.student.fullName} · {item.title}</p>{item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}</li>)}</ul>}
                  </div>
                  <div>
                    <h4 className="mb-2 text-sm font-bold">Pelanggaran</h4>
                    {selectedWeeklyReview.violations.length === 0
                      ? <p className="rounded-lg bg-card p-3 text-sm text-muted-foreground">Belum ada pelanggaran yang dicatat.</p>
                      : <ul className="space-y-2">{selectedWeeklyReview.violations.map((item) => <li key={item.id} className="rounded-lg border border-border bg-card p-3"><p className="font-semibold">{item.student.fullName} · {item.violationType}</p><p className="text-sm text-muted-foreground">{item.repetitions} × {item.pointsPerOccurrence} = {item.repetitions * item.pointsPerOccurrence} poin</p></li>)}</ul>}
                  </div>
                </div>
              </div>
            )}
          </section>
        </section>
      )}

      {canSeeSensitiveRecaps && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <SectionHeading icon={ListChecks} tone="rose" title="Rekap asrama" description="Pilih daftar izin harian atau pelanggaran pekanan." />
          <nav aria-label="Rekap asrama" className="flex flex-wrap gap-2">
            <Button asChild variant={selectedView === "izin" ? undefined : "outline"}><Link href={linkForDate(selectedDate, "izin")}>Daftar Izin</Link></Button>
            <Button asChild variant={selectedView === "pelanggaran" ? undefined : "outline"}><Link href={linkForDate(selectedDate, "pelanggaran")}>Pelanggaran pekanan</Link></Button>
          </nav>
          {selectedView === "izin" && (
            <div>
              <SectionHeading as="h3" icon={CalendarDays} tone="amber" title={`Daftar Izin · ${formatDate(selectedDate)}`}>
                {dailyAbsenceShareUrl && (
                  <Button asChild variant="outline" className="min-h-9 px-3 text-xs">
                    <a href={dailyAbsenceShareUrl} target="_blank" rel="noopener noreferrer">
                      <Share2 className="size-4" aria-hidden />Bagikan ke grup Wali Kelas
                    </a>
                  </Button>
                )}
              </SectionHeading>
              {dailyAbsenceShareUrl && <p className="mt-1 text-xs text-muted-foreground">Pilih grup Wali Kelas yang sesuai sebelum mengirim. Keterangan pribadi tidak disertakan.</p>}
              {absenceRows.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Tidak ada santri berstatus S, I, atau A pada tanggal ini.</p> : (
                <ul className="mt-2 divide-y divide-border">
                  {absenceRows.map((entry) => (
                    <li key={`${entry.journalId}:${entry.studentId}`} className="py-3">
                      <p className="font-semibold">{entry.student.fullName} <span className="text-xs font-normal text-muted-foreground">· {entry.student.nis}</span></p>
                      <p className="text-sm text-muted-foreground">Kamar {entry.journal.room.name} · Status {entry.status}{entry.note ? ` · ${entry.note}` : ""}</p>
                      {profile.role !== "KEPALA_ASRAMA" && (
                        <Link className="text-sm font-semibold text-primary underline" href={`/portfolio?studentId=${entry.student.id}&month=${selectedDateText.slice(0, 7)}`}>Lihat portfolio santri</Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {selectedView === "pelanggaran" && (
            <div>
              <SectionHeading as="h3" icon={AlertTriangle} tone="rose" title={`Pelanggaran pekan ${formatDate(selectedWeekStart)} – ${formatDate(selectedWeekEnd)}`} />
              {violations.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Belum ada pelanggaran yang dicatat pada pekan ini.</p> : (
                <ul className="mt-2 divide-y divide-border">
                  {violations.map((entry) => (
                    <li key={entry.id} className="py-3">
                      <p className="font-semibold">{entry.student.fullName} <span className="text-xs font-normal text-muted-foreground">· {entry.student.nis}</span></p>
                      <p className="text-sm text-muted-foreground">
                        Kamar {entry.review.room.name} · {entry.violationType} · {entry.repetitions} × {entry.pointsPerOccurrence} = {entry.repetitions * entry.pointsPerOccurrence} poin
                      </p>
                      {profile.role !== "KEPALA_ASRAMA" && (
                        <Link className="text-sm font-semibold text-primary underline" href={`/portfolio?studentId=${entry.student.id}&month=${selectedDateText.slice(0, 7)}`}>Lihat portfolio santri</Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
