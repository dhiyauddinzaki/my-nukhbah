import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { AlertTriangle, Award, BookOpen, BookOpenCheck, CalendarDays, Camera, ChartNoAxesColumnIncreasing, CheckCircle2, ClipboardCheck, House, ListChecks, Share2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarReport, PieReport } from "@/features/reports/report-charts";
import { SectionHeading } from "@/components/ui/section-heading";
import { APP_CONFIG } from "@/config/constants";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { canAccess } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { getSupabaseAdminClient } from "@/features/auth/supabase-admin";
import { adabCriteria } from "@/features/dorm/constants";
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
  const requestedRoomId = typeof params.room === "string" ? params.room : "";
  const period = await getActiveSemester();
  const today = new Date(`${todayIso()}T00:00:00.000Z`);
  const todayDate = new Date(`${todayIso()}T00:00:00.000Z`);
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
  const currentWeekEnd = getWeekEnd(thisWeek);
  const progressScope = params.scope === "monthly" ? "monthly" : "semester";
  const requestedProgressMonth = typeof params.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month)
    ? params.month
    : todayIso().slice(0, 7);
  const progressMonthStart = new Date(`${requestedProgressMonth}-01T00:00:00.000Z`);
  const progressMonthEnd = new Date(Date.UTC(
    progressMonthStart.getUTCFullYear(),
    progressMonthStart.getUTCMonth() + 1,
    0,
  ));
  const progressStart = period
    ? progressScope === "monthly" && progressMonthStart > period.startDate ? progressMonthStart : period.startDate
    : todayDate;
  const progressEnd = period
    ? new Date(Math.min(period.endDate.getTime(), todayDate.getTime(), progressScope === "monthly" ? progressMonthEnd.getTime() : Number.MAX_SAFE_INTEGER))
    : todayDate;
  const requestedWeek = typeof params.week === "string" ? parseIsoWeek(params.week) : null;
  const weekCandidate = requestedWeek ?? getWeekStart(dailyDate);
  const selectedWeekStart = period
    ? getWeekEnd(weekCandidate) < period.startDate || weekCandidate > period.endDate
      ? getWeekStart(period.startDate)
      : weekCandidate
    : weekCandidate;
  const selectedWeekEnd = getWeekEnd(selectedWeekStart);
  const canSeeSensitiveRecaps = profile.role === "ADMIN" || profile.role === "KEPALA_ASRAMA";

  const [rooms, dailyAttendanceRows, violations, weeklyAchievements, allExtraAssignments] = period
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
              where: { date: todayDate },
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
              where: { weekStartDate: thisWeek },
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
        db.dormDailyPresence.findMany({
              where: {
                journal: {
                  semesterId: period.id,
                  date: todayDate,
                  ...(profile.role === "MUSYRIF" ? { room: { supervisorId: profile.id } } : {}),
                },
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
            }),
        canSeeSensitiveRecaps
          ? db.dormViolation.findMany({
              where: { review: { semesterId: period.id, weekStartDate: thisWeek } },
              include: {
                student: { select: { id: true, nis: true, fullName: true } },
                review: { include: { room: { select: { name: true } } } },
              },
              orderBy: [{ student: { fullName: "asc" } }, { violationType: "asc" }],
            })
          : Promise.resolve([]),
        canSeeSensitiveRecaps
          ? db.dormAchievement.findMany({
              where: { review: { semesterId: period.id, weekStartDate: thisWeek } },
              include: {
                student: { select: { id: true, nis: true, fullName: true } },
                review: { include: { room: { select: { name: true } } } },
              },
              orderBy: [{ student: { fullName: "asc" } }, { title: "asc" }],
            })
          : Promise.resolve([]),
        db.extraStudentAssignment.findMany({
          where: { semesterId: period.id, program: "TAHFIZH_INTENSIF" },
          select: { studentId: true },
        }),
      ])
    : [[], [], [], [], []];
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
  const [semesterPresenceJournals, semesterAdabReviews, semesterRegularEntries, semesterIntensiveEntries, monthlyJournalRows] = period
    ? await Promise.all([
        rooms.length
          ? db.dormJournal.findMany({
              where: {
                semesterId: period.id,
                roomId: { in: rooms.map(({ id }) => id) },
                date: { gte: progressStart, lte: progressEnd },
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
                weekStartDate: { gte: getWeekStart(progressStart), lte: progressEnd },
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
                date: { gte: progressStart, lte: progressEnd },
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
                weekStartDate: { gte: getWeekStart(progressStart), lte: progressEnd },
                groupId: { in: intensiveGroupIds },
              },
              select: { groupId: true, studentId: true, weekStartDate: true, type: true, pagesCompleted: true, isMurajaahWeek: true },
            })
          : Promise.resolve([]),
        rooms.length
          ? db.dormJournal.findMany({
              where: {
                semesterId: period.id,
                roomId: { in: rooms.map(({ id }) => id) },
                date: { gte: period.startDate, lte: todayDate },
              },
              select: {
                date: true,
                presenceSubmittedAt: true,
                tahajjudSubmittedAt: true,
                pagiSubmittedAt: true,
                soreSubmittedAt: true,
                malamSubmittedAt: true,
              },
            })
          : Promise.resolve([]),
      ])
    : [[], [], [], [], []];
  const [regularEntries, intensiveEntries, ummiEntries] = period
    ? await Promise.all([
        regularGroupIds.length
          ? db.tahfidzEntry.findMany({
              where: {
                semesterId: period.id,
                date: thisWeek,
                halaqahId: { in: regularGroupIds },
                studentId: { notIn: intensiveStudentIds },
              },
              select: { halaqahId: true, studentId: true, type: true, lineCount: true, fromPage: true, toPage: true },
            })
          : Promise.resolve([]),
        intensiveGroupIds.length
          ? db.tahfizhIntensiveEntry.findMany({
              where: {
                semesterId: period.id,
                weekStartDate: thisWeek,
                groupId: { in: intensiveGroupIds },
                studentId: { in: intensiveRosterIds },
              },
              select: { groupId: true, studentId: true, type: true, pagesCompleted: true, isMurajaahWeek: true },
            })
          : Promise.resolve([]),
        ummiGroupIds.length
          ? db.ummiWeeklyEntry.findMany({
              where: {
                semesterId: period.id,
                weekStartDate: thisWeek,
                groupId: { in: ummiGroupIds },
                studentId: { in: ummiRosterIds },
              },
              select: { groupId: true, studentId: true, type: true, stage: true, grade: true },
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
  const dailyPresenceSubmissions = reportRooms.filter((room) => !!room.dormJournals[0]?.presenceSubmittedAt).length;
  const dailyAttendance = dailyAttendanceRows.reduce<Record<string, number>>((totals, row) => {
    totals[row.status] = (totals[row.status] ?? 0) + 1;
    return totals;
  }, {});
  const dailyAttendanceTotal = Object.values(dailyAttendance).reduce((sum, count) => sum + count, 0);
  const dailyAttendanceData = [
    { name: "Hadir", value: dailyAttendance.H ?? 0, fill: "#0f766e" },
    { name: "Sakit", value: dailyAttendance.S ?? 0, fill: "#38bdf8" },
    { name: "Izin", value: dailyAttendance.I ?? 0, fill: "#f59e0b" },
    { name: "Alpa", value: dailyAttendance.A ?? 0, fill: "#ef4444" },
  ];
  const regularTotal = regularHalaqahs.reduce((sum, group) => sum + group.enrollments.length * 3, 0);
  const regularProgress = progressPercent(regularEntries.length, regularTotal);
  const intensiveTotal = intensiveGroups.reduce((sum, group) => sum + group._count.members * 3, 0);
  const intensiveProgress = progressPercent(intensiveEntries.length, intensiveTotal);
  const ummiTotal = ummiGroups.reduce((sum, group) => sum + group._count.members * 2, 0);
  const ummiProgress = progressPercent(ummiEntries.length, ummiTotal);
  const regularZiyadahCount = regularEntries.filter((entry) => entry.type === "ZIYADAH").length;
  const regularMurajaahCount = regularEntries.filter((entry) => entry.type === "MURAJAAH").length;
  const regularStudentCount = new Set(regularEntries.map((entry) => entry.studentId)).size;
  const intensivePagesThisWeek = intensiveEntries.reduce((total, entry) =>
    total + (entry.type === "ZIYADAH" && !entry.isMurajaahWeek ? entry.pagesCompleted ?? 0 : 0), 0);
  const intensiveMurajaahCount = intensiveEntries.filter((entry) =>
    entry.type === "MURAJAAH" || entry.isMurajaahWeek).length;
  const intensiveTasmiCount = intensiveEntries.filter((entry) => entry.type === "TASMI").length;
  const intensiveStudentCount = new Set(intensiveEntries.map((entry) => entry.studentId)).size;
  const ummiLearningCount = ummiEntries.filter((entry) => entry.type === "LEARNING").length;
  const ummiExamCount = ummiEntries.filter((entry) => entry.type === "EXAM").length;
  const ummiStudentCount = new Set(ummiEntries.map((entry) => entry.studentId)).size;
  const weeklyRoomDone = reportRooms.reduce((total, room) => {
    const review = room.weeklyReviews[0];
    return total + [
      review?.adabSubmittedAt,
      review?.violationsSubmittedAt,
      review?.achievementsSubmittedAt,
    ].filter(Boolean).length;
  }, 0);
  const weeklyRoomTotal = reportRooms.length * 3;
  const weeklyRoomProgress = progressPercent(weeklyRoomDone, weeklyRoomTotal);
  const monthlyCompletionData: { name: string; value: number }[] = [];
  if (period && reportRooms.length > 0) {
    const lastReportDate = new Date(Math.min(todayDate.getTime(), period.endDate.getTime()));
    const monthCursor = new Date(Date.UTC(period.startDate.getUTCFullYear(), period.startDate.getUTCMonth(), 1));
    while (monthCursor <= lastReportDate) {
      const monthStartDate = new Date(monthCursor);
      const monthEndDate = new Date(Date.UTC(monthCursor.getUTCFullYear(), monthCursor.getUTCMonth() + 1, 0));
      const expectedStart = new Date(Math.max(monthStartDate.getTime(), period.startDate.getTime()));
      const expectedEnd = new Date(Math.min(monthEndDate.getTime(), lastReportDate.getTime()));
      const daysInRange = Math.max(0, Math.floor((expectedEnd.getTime() - expectedStart.getTime()) / 86400000) + 1);
      const monthRows = monthlyJournalRows.filter((journal) =>
        journal.date.getUTCFullYear() === monthCursor.getUTCFullYear()
        && journal.date.getUTCMonth() === monthCursor.getUTCMonth());
      const completedInputs = monthRows.reduce((total, journal) => total + [
        journal.presenceSubmittedAt,
        journal.tahajjudSubmittedAt,
        journal.pagiSubmittedAt,
        journal.soreSubmittedAt,
        journal.malamSubmittedAt,
      ].filter(Boolean).length, 0);
      monthlyCompletionData.push({
        name: new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(monthCursor),
        value: progressPercent(completedInputs, daysInRange * reportRooms.length * 5),
      });
      monthCursor.setUTCMonth(monthCursor.getUTCMonth() + 1);
    }
  }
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
    weekStart: formatDate(thisWeek),
    weekEnd: formatDate(currentWeekEnd),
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
  const dailyAbsenceRows = dailyAttendanceRows.filter((entry) => entry.status !== "H");
  const dailyAbsenceShareEntries = dailyAbsenceRows.flatMap((entry) => {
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
        date: formatDate(todayDate),
        entries: dailyAbsenceShareEntries,
      }))
    : null;

  const progressHref = (scope: "monthly" | "semester") => `/asrama?${new URLSearchParams({
    scope,
    month: requestedProgressMonth,
    date: selectedDateText,
    week: getIsoWeekValue(selectedWeekStart),
    room: selectedRoomId,
  })}#rekap-akumulasi`;

  return (
    <div className="space-y-5">
      <div className="relative">
        <section className="hero asrama-hero">
          <p className="eyebrow" style={{ color: "#a9e4dc" }}>{APP_CONFIG.name}</p>
          <h1 className="serif" style={{ fontSize: "40px", maxWidth: "760px", marginTop: "12px" }}>Rekap Asrama</h1>
          <p className="row g8" style={{ marginTop: "18px", color: "#d7efe9" }}>
            <CalendarDays className="size-4 shrink-0" aria-hidden />{period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
          </p>
        </section>

        <section className="floating-card relative z-10 mx-auto -mt-12 w-[calc(100%_-_2rem)] max-w-4xl space-y-4 rounded-2xl border border-teal-200/80 bg-card/95 p-4 backdrop-blur dark:border-teal-900/80 sm:-mt-14 sm:p-5">
          <SectionHeading
            icon={CalendarDays}
            tone="teal"
            eyebrow={new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: APP_CONFIG.timeZone }).format(today)}
            title="Ringkasan hari ini"
            description={`${dailyDone}/${dailyTotal} jurnal kegiatan asrama terkirim · ${reportRooms.length} kamar terpantau`}
          />
          <div className="grid items-center gap-3 sm:grid-cols-[minmax(190px,.8fr)_1.2fr]">
            <div className="min-w-0">
              <PieReport
                data={dailyAttendanceData}
                centerValue={dailyAttendanceTotal}
                centerLabel="catatan kehadiran"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Hadir", value: dailyAttendance.H ?? 0, tone: "border-teal-200 bg-teal-50/70 text-teal-900 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-100" },
                { label: "Sakit", value: dailyAttendance.S ?? 0, tone: "border-sky-200 bg-sky-50/70 text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100" },
                { label: "Izin", value: dailyAttendance.I ?? 0, tone: "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100" },
                { label: "Alpa", value: dailyAttendance.A ?? 0, tone: "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100" },
              ].map((item) => (
                <article key={item.label} className={`rounded-xl border p-3 ${item.tone}`}>
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums">{item.value}</p>
                </article>
              ))}
              <article className="col-span-2 rounded-xl border border-border bg-background/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted-foreground">Kelengkapan jurnal harian</p>
                  <p className="text-sm font-extrabold tabular-nums">{dailyProgress}%</p>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{dailyDone} dari {dailyTotal} catatan · 5 jenis input per kamar</p>
                <div className="mt-2"><ProgressBar value={dailyProgress} /></div>
              </article>
            </div>
          </div>
          {canSeeSensitiveRecaps && (
            <section className="panel-notice rounded-2xl border p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold">Izin hari ini</h3>
                  <p className="text-xs text-muted-foreground">
                    {dailyAbsenceRows.length} santri berstatus sakit, izin, atau alpa · {dailyPresenceSubmissions}/{reportRooms.length} laporan masuk
                  </p>
                </div>
                {dailyAbsenceShareUrl && (
                  <Button asChild variant="outline" className="min-h-9 px-3 text-xs">
                    <a href={dailyAbsenceShareUrl} target="_blank" rel="noopener noreferrer">
                      <Share2 className="size-4" aria-hidden />Bagikan ke Wali Kelas
                    </a>
                  </Button>
                )}
              </div>
              {dailyAbsenceRows.length === 0 ? (
                <p className="mt-3 rounded-xl bg-card/70 p-3 text-sm text-muted-foreground">
                  {dailyPresenceSubmissions === 0
                    ? "Belum ada laporan kehadiran yang dikirim hari ini."
                    : dailyPresenceSubmissions < reportRooms.length
                      ? `Belum ada izin pada laporan yang masuk. ${reportRooms.length - dailyPresenceSubmissions} kamar belum mengirim kehadiran.`
                      : "Alhamdulillah, tidak ada catatan izin atau ketidakhadiran hari ini."}
                </p>
              ) : (
                <ul className="mt-3 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                  {dailyAbsenceRows.map((entry) => (
                    <li key={`${entry.journalId}:${entry.studentId}`} className="rounded-xl border border-border/70 bg-card/80 px-3 py-2">
                      <p className="truncate text-sm font-bold">{entry.student.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        Kelas {entry.student.enrollments[0]?.classroom?.name ?? "—"} · Kamar {entry.journal.room.name} · {entry.status}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {dailyAbsenceShareUrl && <p className="mt-2 text-[11px] text-muted-foreground">Pesan WhatsApp memuat status dan kelas saja, tanpa keterangan pribadi.</p>}
            </section>
          )}
        </section>
      </div>

      {period && reportRooms.length > 0 && (
        <section className="asrama-room-section">
          <div className="row between wrap g12">
            <div>
              <p className="eyebrow" style={{ color: "var(--gold-ink)" }}>Rekap kamar</p>
              <h2 className="serif t24 w6">Aktivitas per kamar</h2>
            </div>
            <span className="chip"><CalendarDays className="size-[14px]" aria-hidden />{formatDate(todayDate)}</span>
          </div>
          <div className="grid c3 g16 asrama-room-grid">
            {reportRooms.map((room, index) => {
              const journal = room.dormJournals[0];
              const review = room.weeklyReviews[0];
              const activity = [
                journal?.presenceSubmittedAt,
                journal?.tahajjudSubmittedAt,
                journal?.pagiSubmittedAt,
                journal?.soreSubmittedAt,
                journal?.malamSubmittedAt,
                review?.adabSubmittedAt,
                review?.achievementsSubmittedAt,
              ];
              const done = activity.filter(Boolean).length;
              const percent = progressPercent(done, activity.length);
              const tone = ["teal", "amber", "indigo", "emerald", "rose", "violet"][index % 6];
              return (
                <Link key={room.id} href={`/asrama?room=${room.id}&date=${selectedDateText}&week=${getIsoWeekValue(selectedWeekStart)}#rincian-input`} className={`card p20 col g16 tone-${tone} asrama-room-card`}>
                  <div className="row between top">
                    <div className="row g12">
                      <span className="ibox"><House className="size-5" aria-hidden /></span>
                      <div><h3 className="w8 t16">{room.name}</h3><p className="t12 muted">{room._count.enrollments} santri · {room.supervisor?.displayName ?? "Belum ada Murabbi"}</p></div>
                    </div>
                    <span className="ring" style={{ "--p": percent, "--s": "56px" } as React.CSSProperties}><b className="tnum t12">{percent}%</b></span>
                  </div>
                  <div className="row g6">
                    {activity.map((value, activityIndex) => (
                      <span key={activityIndex} className={`dot-m ${value ? "ok" : ""}`} aria-label={value ? "Sudah diisi" : "Belum diisi"}>
                        {value && <CheckCircle2 className="size-3" aria-hidden />}
                      </span>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
          <p className="t12 muted row g16 wrap asrama-legend">
            <span className="row g6"><span className="dot-m ok" />Lengkap</span>
            <span className="row g6"><span className="dot-m" />Belum diisi</span>
            <span>Tujuh indikator: jurnal harian dan tinjauan pekanan.</span>
          </p>
        </section>
      )}

      {!period && <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">Belum ada semester aktif.</p>}

      {period && (
        <section className="panel-info space-y-4 rounded-2xl border border-border p-4 sm:p-5">
          <SectionHeading
            icon={ClipboardCheck}
            tone="amber"
            eyebrow="Harian · Pekanan · Bulanan"
            title="Kelengkapan Input"
            description="Pantau laporan yang sudah masuk. Rekap ini selalu memakai hari dan pekan berjalan."
          >
            {canSeeSensitiveRecaps && reportRooms.length > 0 && (
              <Button asChild variant="outline" className="min-h-9 px-3 text-xs">
                <a href={weeklyShareUrl} target="_blank" rel="noopener noreferrer">
                  <Share2 className="size-4" aria-hidden />Bagikan ringkasan ke Mudir
                </a>
              </Button>
            )}
          </SectionHeading>
          <div className="grid gap-3 xl:grid-cols-3">
            <section className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/70 dark:bg-amber-950/15">
              <SectionHeading as="h3" icon={House} tone="amber" title="Hari ini · Kamar" description={`${formatDate(todayDate)} · kelima jenis jurnal`} />
              {reportRooms.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Belum ada kamar berpenghuni.</p> : (
                <ul className="mt-3 divide-y divide-amber-900/10">
                  {reportRooms.map((room) => {
                    const journal = room.dormJournals[0];
                    const done = journal
                      ? [journal.presenceSubmittedAt, journal.tahajjudSubmittedAt, journal.pagiSubmittedAt, journal.soreSubmittedAt, journal.malamSubmittedAt].filter(Boolean).length
                      : 0;
                    const percent = progressPercent(done, 5);
                    const href = `/asrama?${new URLSearchParams({
                      room: room.id,
                      date: todayIso(),
                      week: getIsoWeekValue(thisWeek),
                    })}#rincian-input`;
                    return (
                      <li key={room.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <Link href={href} className="min-w-0 truncate text-sm font-bold hover:underline">{room.name}</Link>
                          <span className="shrink-0 text-xs font-extrabold tabular-nums">{done}/5 · {percent}%</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{room.supervisor?.displayName ?? "Belum ada Murabbi"} · {room._count.enrollments} santri</p>
                        <div className="mt-1.5"><ProgressBar value={percent} color={percent === 100 ? "bg-emerald-600" : "bg-amber-500"} /></div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-teal-200/80 bg-teal-50/35 p-4 dark:border-teal-900/70 dark:bg-teal-950/15">
              <SectionHeading as="h3" icon={BookOpenCheck} tone="teal" title="Pekan ini · Halaqah & Kamar" description={`${formatDate(thisWeek)} – ${formatDate(currentWeekEnd)}`} />
              <div className="mt-3 space-y-3">
                {[
                  { label: "Tahfizh reguler", done: regularEntries.length, total: regularTotal, color: "bg-teal-600" },
                  { label: "Tahfizh Intensif", done: intensiveEntries.length, total: intensiveTotal, color: "bg-amber-600" },
                  { label: "Tahsin UMMI", done: ummiEntries.length, total: ummiTotal, color: "bg-sky-600" },
                  { label: "Jurnal pekanan kamar", done: weeklyRoomDone, total: weeklyRoomTotal, color: "bg-violet-600" },
                ].map((item) => {
                  const percentage = progressPercent(item.done, item.total);
                  return (
                    <div key={item.label}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold">{item.label}</span>
                        <span className="font-bold tabular-nums">{item.done}/{item.total} · {percentage}%</span>
                      </div>
                      <ProgressBar value={percentage} color={item.color} />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-indigo-200/80 bg-indigo-50/35 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/15">
              <SectionHeading as="h3" icon={ChartNoAxesColumnIncreasing} tone="indigo" title="Kelengkapan bulanan" description="Persentase jurnal harian per bulan sejak awal semester." />
              {monthlyCompletionData.length > 0
                ? <BarReport data={monthlyCompletionData} label="Kelengkapan %" maxValue={100} />
                : <p className="mt-4 rounded-xl bg-card/70 p-3 text-sm text-muted-foreground">Grafik akan tersedia setelah periode berjalan.</p>}
            </section>
          </div>
        </section>
      )}

      {period && (
        <section id="rekap-akumulasi" className="space-y-4 border-t-2 border-dashed border-teal-300 pt-5 dark:border-teal-900">
          <SectionHeading
            icon={ChartNoAxesColumnIncreasing}
            tone="violet"
            title="Rekap Akumulasi Capaian Santri"
            description={`Capaian santri pekan ${formatDate(thisWeek)} – ${formatDate(currentWeekEnd)}, dilanjutkan rekap bulanan atau semesteran.`}
          />

          <section className="panel-info space-y-4 rounded-2xl border border-border p-4 sm:p-5">
            <SectionHeading
              icon={CalendarDays}
              tone="teal"
              eyebrow={`Pekan ini · ${formatDate(thisWeek)} – ${formatDate(currentWeekEnd)}`}
              title="Capaian pekanan"
              description="Akumulasi hasil belajar, murajaah, tahsin, apresiasi, dan kedisiplinan."
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  title: "Tahfizh reguler",
                  icon: BookOpen,
                  tone: "border-teal-200 bg-teal-50/60 dark:border-teal-900 dark:bg-teal-950/20",
                  metrics: [
                    `${regularZiyadahCount} entri ziyadah`,
                    `${regularMurajaahCount} entri murajaah`,
                    `${regularStudentCount} santri tercatat`,
                  ],
                },
                {
                  title: "Tahfizh Intensif",
                  icon: BookOpenCheck,
                  tone: "border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20",
                  metrics: [
                    `${intensivePagesThisWeek} halaman ziyadah`,
                    `${intensiveMurajaahCount} catatan murajaah`,
                    `${intensiveTasmiCount} ujian tasmi' · ${intensiveStudentCount} santri`,
                  ],
                },
                {
                  title: "Tahsin UMMI",
                  icon: Sparkles,
                  tone: "border-sky-200 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/20",
                  metrics: [
                    `${ummiLearningCount} pembelajaran`,
                    `${ummiExamCount} ujian`,
                    `${ummiStudentCount} santri tercatat`,
                  ],
                },
                {
                  title: "Asrama",
                  icon: House,
                  tone: "border-rose-200 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/20",
                  metrics: [
                    `${weeklyAdabCompleteRooms.length}/${reportRooms.length} kamar menuntaskan Huquq Sittah`,
                    `${weeklyAchievementCount} apresiasi tercatat`,
                    `${weeklyViolationOccurrences} pelanggaran · ${weeklyViolationPoints} poin`,
                  ],
                },
              ].map(({ title, icon: Icon, tone, metrics }) => (
                <article key={title} className={`rounded-2xl border p-3 ${tone}`}>
                  <h3 className="flex items-center gap-2 font-bold"><Icon className="size-4" aria-hidden />{title}</h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                    {metrics.map((metric) => <li key={metric}>{metric}</li>)}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section className="panel-info space-y-4 rounded-2xl border border-border p-4 sm:p-5">
            <SectionHeading
              icon={ChartNoAxesColumnIncreasing}
              tone="violet"
              eyebrow={progressScope === "monthly" ? `Bulanan · ${new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(progressMonthStart)}` : "Semesteran"}
              title="Rekap akumulasi perkembangan"
              description={`Data ${progressScope === "monthly" ? "pada bulan terpilih" : `selama ${semesterLabel[period.name]}`} · target ziyadah ${APP_CONFIG.intensiveSemesterTargetPages} halaman.`}
            >
              <div className="flex flex-wrap items-end gap-2">
                <nav aria-label="Rentang rekap capaian" className="flex rounded-xl border border-border bg-background p-1">
                  <Link href={progressHref("monthly")} aria-current={progressScope === "monthly" ? "page" : undefined}
                    className={`rounded-lg px-3 py-2 text-xs font-bold ${progressScope === "monthly" ? "bg-violet-700 text-white" : "text-muted-foreground hover:bg-muted"}`}>
                    Bulanan
                  </Link>
                  <Link href={progressHref("semester")} aria-current={progressScope === "semester" ? "page" : undefined}
                    className={`rounded-lg px-3 py-2 text-xs font-bold ${progressScope === "semester" ? "bg-violet-700 text-white" : "text-muted-foreground hover:bg-muted"}`}>
                    Semesteran
                  </Link>
                </nav>
                {progressScope === "monthly" && (
                  <form action="/asrama" method="get" className="panel-form flex flex-wrap items-end gap-2 rounded-xl border p-2">
                    <input type="hidden" name="scope" value="monthly" />
                    <input type="hidden" name="date" value={selectedDateText} />
                    <input type="hidden" name="week" value={getIsoWeekValue(selectedWeekStart)} />
                    <input type="hidden" name="room" value={selectedRoomId} />
                    <label className="grid gap-1 text-[11px] font-semibold">Bulan
                      <input type="month" name="month" value={requestedProgressMonth}
                        min={period.startDate.toISOString().slice(0, 7)}
                        max={todayIso().slice(0, 7)}
                        className="min-h-9 rounded-lg border border-border bg-background px-2 text-xs" />
                    </label>
                    <Button type="submit" variant="outline" className="min-h-9 px-3 text-xs">Tampilkan</Button>
                  </form>
                )}
              </div>
            </SectionHeading>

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
        </section>
      )}

      {period && canSeeSensitiveRecaps && (
        <section id="rincian-input" className="panel-info space-y-5 rounded-2xl border border-border p-4 sm:p-5">
          <SectionHeading
            icon={ClipboardCheck}
            tone="sky"
            eyebrow="Pemeriksaan · Admin & Kepala Asrama"
            title="Rincian hasil input"
            description="Pilih kamar, tanggal, dan pekan untuk melihat data yang sudah dikirim."
          />

          <form action="/asrama" method="get" className="panel-form grid gap-3 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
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
        <section className="panel-info space-y-4 rounded-2xl border border-border p-4 sm:p-5">
          <SectionHeading
            icon={ListChecks}
            tone="rose"
            eyebrow={`Pekan ini · ${formatDate(thisWeek)} – ${formatDate(currentWeekEnd)}`}
            title="Apresiasi & pelanggaran"
            description="Catatan yang telah diperiksa pada pekan berjalan."
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="panel-notice rounded-2xl border p-4">
              <SectionHeading as="h3" icon={Award} tone="amber" title={`Apresiasi · ${weeklyAchievements.length}`} />
              {weeklyAchievements.length === 0 ? (
                <p className="mt-3 rounded-xl bg-card/70 p-3 text-sm text-muted-foreground">Belum ada apresiasi tercatat pekan ini.</p>
              ) : (
                <ul className="mt-3 max-h-80 divide-y divide-border overflow-y-auto">
                  {weeklyAchievements.map((entry) => (
                    <li key={entry.id} className="py-2.5">
                      <p className="text-sm font-bold">{entry.student.fullName} · {entry.title}</p>
                      <p className="text-xs text-muted-foreground">Kamar {entry.review.room.name}{entry.description ? ` · ${entry.description}` : ""}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/70 dark:bg-rose-950/15">
              <SectionHeading as="h3" icon={AlertTriangle} tone="rose" title={`Pelanggaran · ${weeklyViolationOccurrences}`} />
              {violations.length === 0 ? (
                <p className="mt-3 rounded-xl bg-card/70 p-3 text-sm text-muted-foreground">Belum ada pelanggaran tercatat pekan ini.</p>
              ) : (
                <ul className="mt-3 max-h-80 divide-y divide-border overflow-y-auto">
                  {violations.map((entry) => (
                    <li key={entry.id} className="py-2.5">
                      <p className="text-sm font-bold">{entry.student.fullName} · {entry.violationType}</p>
                      <p className="text-xs text-muted-foreground">
                        Kamar {entry.review.room.name} · {entry.repetitions} × {entry.pointsPerOccurrence} = {entry.repetitions * entry.pointsPerOccurrence} poin
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </section>
      )}
    </div>
  );
}
