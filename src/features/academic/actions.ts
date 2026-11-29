"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile } from "@/features/auth/session";
import { db } from "@/lib/db";

class InputError extends Error {}

const uuid = z.uuid();
const optionalId = z.union([uuid, z.literal("")]).transform((value) => value || null);
const groupName = z.string().trim().min(1).max(80);
const sourceSelection = z.string().transform((value, ctx) => {
  const [semesterId, kind, groupId, ...extra] = value.split("|");
  const parsed = z.object({
    semesterId: uuid,
    kind: z.enum(["classroom", "room", "halaqah"]),
    groupId: uuid,
  }).safeParse({ semesterId, kind, groupId });
  if (extra.length > 0 || !parsed.success) {
    ctx.addIssue({ code: "custom", message: "Pilih kelompok asal yang valid." });
    return z.NEVER;
  }
  return parsed.data;
});
const commands = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("year"),
    name: z.string().trim().regex(/^\d{4}\/\d{4}$/),
    startDate: z.iso.date(),
    oddEnd: z.iso.date(),
    endDate: z.iso.date(),
  }),
  z.object({
    operation: z.literal("activate"),
    semesterId: uuid,
    confirmActivation: z.literal("true"),
  }),
  z.object({
    operation: z.literal("bulkEnroll"),
    sourceSelection,
    classroomId: optionalId,
    roomId: optionalId,
    halaqahId: optionalId,
  }),
  z.object({
    operation: z.literal("student"),
    studentId: optionalId,
    nis: z.string().trim().min(1).max(32),
    fullName: z.string().trim().min(1).max(120),
  }),
  z.object({
    operation: z.literal("guardianRoster"),
    guardianId: uuid,
    studentIds: z.array(uuid).max(2000),
  }),
  z.object({
    operation: z.literal("group"),
    semesterId: uuid,
    groupId: optionalId,
    kind: z.enum(["classroom", "room", "halaqah"]),
    name: groupName,
    staffId: optionalId,
  }),
  z.object({
    operation: z.literal("enroll"),
    semesterId: uuid,
    studentId: uuid,
    classroomId: optionalId,
    roomId: optionalId,
    halaqahId: optionalId,
  }),
  z.object({
    operation: z.literal("extraGroup"),
    semesterId: uuid,
    groupId: optionalId,
    program: z.enum(["TAHFIZH_INTENSIF", "TAHSIN_UMMI"]),
    name: groupName,
    teacherId: uuid,
  }),
  z.object({
    operation: z.literal("extraRoster"),
    semesterId: uuid,
    groupId: uuid,
    program: z.enum(["TAHFIZH_INTENSIF", "TAHSIN_UMMI"]),
    studentIds: z.array(uuid).max(2000),
  }),
]);

type Command = z.infer<typeof commands>;
type Transaction = Prisma.TransactionClient;

async function createYear(tx: Transaction, input: Extract<Command, { operation: "year" }>) {
  const [startYear, endYear] = input.name.split("/").map(Number);
  const [startDate, oddEnd, endDate] = [input.startDate, input.oddEnd, input.endDate].map((date) => new Date(date));
  if (
    endYear !== startYear + 1 ||
    startDate.getUTCFullYear() !== startYear ||
    endDate.getUTCFullYear() !== endYear ||
    startDate > oddEnd || oddEnd >= endDate
  ) {
    throw new InputError("Periksa urutan tanggal dan nama tahun ajaran, misalnya 2026/2027.");
  }

  const overlap = await tx.academicYear.findFirst({
    where: { startDate: { lte: endDate }, endDate: { gte: startDate } },
    select: { id: true },
  });
  if (overlap) throw new InputError("Rentang tanggal bertumpang tindih dengan tahun ajaran lain.");

  const evenStart = new Date(oddEnd);
  evenStart.setUTCDate(evenStart.getUTCDate() + 1);
  await tx.academicYear.create({
    data: {
      name: input.name,
      startDate,
      endDate,
      semesters: {
        create: [
          { name: "GANJIL", startDate, endDate: oddEnd },
          { name: "GENAP", startDate: evenStart, endDate },
        ],
      },
    },
  });
}

async function activateSemester(tx: Transaction, semesterId: string) {
  const [target, activeSemester, latestClosed, activeYear] = await Promise.all([
    tx.semester.findUnique({ where: { id: semesterId } }),
    tx.semester.findFirst({ where: { isActive: true } }),
    tx.semester.findFirst({ where: { closedAt: { not: null } }, orderBy: { endDate: "desc" }, select: { endDate: true } }),
    tx.academicYear.findFirst({ where: { isActive: true } }),
  ]);
  if (!target || target.closedAt || target.isActive) {
    throw new InputError("Pilih semester yang belum aktif dan belum diarsipkan.");
  }

  const latestEndDate = [activeSemester?.endDate, latestClosed?.endDate]
    .filter((date): date is Date => date !== undefined)
    .sort((left, right) => right.getTime() - left.getTime())[0];
  if (latestEndDate && target.startDate <= latestEndDate) {
    throw new InputError("Semester baru harus dimulai setelah periode aktif/arsip terakhir.");
  }

  if (activeSemester) {
    await tx.semester.update({
      where: { id: activeSemester.id },
      data: { isActive: false, closedAt: new Date() },
    });
  }
  if (activeYear && activeYear.id !== target.academicYearId) {
    await tx.academicYear.update({ where: { id: activeYear.id }, data: { isActive: false } });
  }
  if (!activeYear || activeYear.id !== target.academicYearId) {
    await tx.academicYear.update({ where: { id: target.academicYearId }, data: { isActive: true } });
  }
  await tx.semester.update({ where: { id: target.id }, data: { isActive: true } });
}

async function bulkEnroll(tx: Transaction, input: Extract<Command, { operation: "bulkEnroll" }>) {
  if (!input.classroomId && !input.roomId && !input.halaqahId) {
    throw new InputError("Pilih setidaknya satu kelompok tujuan.");
  }

  const [sourceSemester, targetSemester] = await Promise.all([
    tx.semester.findFirst({
      where: {
        id: input.sourceSelection.semesterId,
        isActive: false,
        closedAt: { not: null },
      },
      select: { id: true },
    }),
    tx.semester.findFirst({
      where: { isActive: true, closedAt: null, academicYear: { isActive: true } },
      select: { id: true, academicYearId: true },
    }),
  ]);
  if (!sourceSemester) throw new InputError("Kelompok asal harus berasal dari semester arsip.");
  if (!targetSemester) throw new InputError("Aktifkan semester tujuan terlebih dahulu.");

  const { kind, groupId } = input.sourceSelection;
  const sourceGroup = kind === "classroom"
    ? await tx.classroom.findFirst({ where: { id: groupId, semesterId: sourceSemester.id }, select: { id: true } })
    : kind === "room"
      ? await tx.room.findFirst({ where: { id: groupId, semesterId: sourceSemester.id }, select: { id: true } })
      : await tx.halaqah.findFirst({ where: { id: groupId, semesterId: sourceSemester.id }, select: { id: true } });
  if (!sourceGroup) throw new InputError("Kelompok asal tidak cocok dengan semester arsip yang dipilih.");

  const sourceWhere: Prisma.EnrollmentWhereInput = { semesterId: sourceSemester.id };
  if (kind === "classroom") sourceWhere.classroomId = groupId;
  if (kind === "room") sourceWhere.roomId = groupId;
  if (kind === "halaqah") sourceWhere.halaqahId = groupId;
  const sourceEnrollments = await tx.enrollment.findMany({ where: sourceWhere, select: { studentId: true } });
  const studentIds = sourceEnrollments.map(({ studentId }) => studentId);
  if (studentIds.length === 0) throw new InputError("Kelompok asal belum memiliki santri.");

  const [classroom, room, halaqah] = await Promise.all([
    input.classroomId
      ? tx.classroom.findFirst({ where: { id: input.classroomId, semesterId: targetSemester.id }, select: { id: true } })
      : null,
    input.roomId
      ? tx.room.findFirst({ where: { id: input.roomId, semesterId: targetSemester.id }, select: { id: true } })
      : null,
    input.halaqahId
      ? tx.halaqah.findFirst({ where: { id: input.halaqahId, semesterId: targetSemester.id }, select: { id: true } })
      : null,
  ]);
  if ((input.classroomId && !classroom) || (input.roomId && !room) || (input.halaqahId && !halaqah)) {
    throw new InputError("Kelompok tujuan harus berasal dari semester aktif.");
  }

  const alreadyEnrolled = await tx.enrollment.findMany({
    where: { semesterId: targetSemester.id, studentId: { in: studentIds } },
    select: { studentId: true },
  });
  const existingIds = new Set(alreadyEnrolled.map(({ studentId }) => studentId));
  const newStudentIds = studentIds.filter((studentId) => !existingIds.has(studentId));
  if (newStudentIds.length === 0) {
    throw new InputError("Semua santri kelompok ini sudah memiliki penempatan di semester aktif.");
  }

  await tx.enrollment.createMany({
    data: newStudentIds.map((studentId) => ({
      studentId,
      academicYearId: targetSemester.academicYearId,
      semesterId: targetSemester.id,
      classroomId: input.classroomId,
      roomId: input.roomId,
      halaqahId: input.halaqahId,
    })),
  });
  const skippedCount = studentIds.length - newStudentIds.length;
  return `Penempatan baru disimpan untuk ${newStudentIds.length} santri.${skippedCount ? ` ${skippedCount} santri yang sudah memiliki penempatan tidak diubah.` : ""}`;
}

async function saveGroup(tx: Transaction, input: Extract<Command, { operation: "group" }>) {
  const { semesterId, groupId, staffId, name, kind } = input;
  if (staffId && kind !== "classroom") {
    const staff = await tx.profile.findFirst({ where: { id: staffId, role: "MUSYRIF", isActive: true } });
    if (!staff) throw new InputError(kind === "room" ? "Pilih Murabbi aktif." : "Pilih Muhaffizh aktif.");
  }
  const where = groupId ? { semesterId_id: { semesterId, id: groupId } } : null;

  switch (kind) {
    case "classroom":
      if (where) await tx.classroom.update({ where, data: { name } });
      else await tx.classroom.create({ data: { semesterId, name } });
      break;
    case "room":
      if (where) await tx.room.update({ where, data: { name, supervisorId: staffId } });
      else await tx.room.create({ data: { semesterId, name, supervisorId: staffId } });
      break;
    case "halaqah":
      if (where) await tx.halaqah.update({ where, data: { name, teacherId: staffId } });
      else await tx.halaqah.create({ data: { semesterId, name, teacherId: staffId } });
      break;
  }
}

async function applyCommand(tx: Transaction, input: Command) {
  switch (input.operation) {
    case "year":
      return createYear(tx, input);
    case "activate":
      return activateSemester(tx, input.semesterId);
    case "bulkEnroll":
      return bulkEnroll(tx, input);
    case "student": {
      const { studentId, nis, fullName } = input;
      if (studentId) await tx.student.update({ where: { id: studentId }, data: { nis, fullName } });
      else await tx.student.create({ data: { nis, fullName } });
      return;
    }
    case "guardianRoster": {
      if (new Set(input.studentIds).size !== input.studentIds.length) {
        throw new InputError("Daftar santri mengandung pilihan ganda.");
      }
      const guardian = await tx.profile.findFirst({
        where: { id: input.guardianId, role: "WALI_SANTRI", isActive: true },
        select: { id: true },
      });
      if (!guardian) throw new InputError("Pilih akun Wali Santri yang aktif.");
      await tx.guardianStudent.updateMany({
        where: { guardianId: guardian.id, isActive: true },
        data: { isActive: false },
      });
      for (const studentId of input.studentIds) {
        await tx.guardianStudent.upsert({
          where: { guardianId_studentId: { guardianId: guardian.id, studentId } },
          create: { guardianId: guardian.id, studentId, isActive: true },
          update: { isActive: true },
        });
      }
      return;
    }
  }

  const semester = await tx.semester.findFirst({
    where: { id: input.semesterId, isActive: true, closedAt: null, academicYear: { isActive: true } },
    select: { id: true, academicYearId: true },
  });
  if (!semester) throw new InputError("Perubahan penempatan dan kelompok hanya tersedia di semester aktif.");

  if (input.operation === "group") return saveGroup(tx, input);
  if (input.operation === "extraGroup") {
    const teacher = await tx.profile.findFirst({
      where: { id: input.teacherId, role: "MUSYRIF", isActive: true },
      select: { id: true },
    });
    if (!teacher) throw new InputError("Pilih Muhaffizh aktif.");
    if (!input.groupId) {
      const maxGroups = input.program === "TAHFIZH_INTENSIF" ? 5 : 10;
      const count = await tx.extraHalaqah.count({ where: { semesterId: semester.id, program: input.program } });
      if (count >= maxGroups) {
        throw new InputError(`Jumlah halaqah ${input.program === "TAHFIZH_INTENSIF" ? "Tahfizh Intensif" : "Tahsin UMMI"} maksimal ${maxGroups}.`);
      }
      await tx.extraHalaqah.create({
        data: {
          semesterId: semester.id,
          program: input.program,
          name: input.name,
          teacherId: input.teacherId,
        },
      });
    } else {
      const existing = await tx.extraHalaqah.findFirst({
        where: { id: input.groupId, semesterId: semester.id, program: input.program },
        select: { id: true },
      });
      if (!existing) throw new InputError("Kelompok ekstra tidak ditemukan pada program yang dipilih.");
      await tx.extraHalaqah.update({
        where: { semesterId_id: { semesterId: semester.id, id: input.groupId } },
        data: { name: input.name, teacherId: input.teacherId },
      });
    }
    return;
  }
  if (input.operation === "extraRoster") {
    const group = await tx.extraHalaqah.findFirst({
      where: { id: input.groupId, semesterId: semester.id, program: input.program },
      select: { id: true },
    });
    if (!group) throw new InputError("Kelompok ekstra tidak ditemukan pada semester aktif.");
    if (new Set(input.studentIds).size !== input.studentIds.length) {
      throw new InputError("Daftar santri mengandung pilihan ganda.");
    }
    if (input.studentIds.length > 0) {
      const currentAssignments = await tx.extraStudentAssignment.findMany({
        where: {
          semesterId: semester.id,
          studentId: { in: input.studentIds },
          groupId: { not: group.id },
        },
        include: { group: { select: { name: true } } },
      });
      const otherProgramAssignment = currentAssignments.find((assignment) => assignment.program !== input.program);
      if (otherProgramAssignment) {
        throw new InputError(`${otherProgramAssignment.group.name} sudah memiliki santri yang dipilih. Keluarkan santri dari program tersebut sebelum memindahkannya.`);
      }
    }
    await tx.extraStudentAssignment.deleteMany({ where: { semesterId: semester.id, groupId: group.id } });
    if (input.studentIds.length > 0) {
      await tx.extraStudentAssignment.deleteMany({
        where: {
          semesterId: semester.id,
          program: input.program,
          studentId: { in: input.studentIds },
        },
      });
      await tx.extraStudentAssignment.createMany({
        data: input.studentIds.map((studentId) => ({
          academicYearId: semester.academicYearId,
          semesterId: semester.id,
          program: input.program,
          groupId: group.id,
          studentId,
        })),
      });
    }
    return;
  }

  const { studentId, classroomId, roomId, halaqahId } = input;
  const assignment = { classroomId, roomId, halaqahId };
  await tx.enrollment.upsert({
    where: { semesterId_studentId: { semesterId: semester.id, studentId } },
    create: { semesterId: semester.id, academicYearId: semester.academicYearId, studentId, ...assignment },
    update: assignment,
  });
}

export async function saveMasterData(data: FormData): Promise<{ ok: boolean; message: string }> {
  const profile = await getActiveProfile();
  if (profile?.role !== "ADMIN") return { ok: false, message: "Akses hanya untuk Admin." };

  const rawData: Record<string, FormDataEntryValue | FormDataEntryValue[]> = Object.fromEntries(data);
  if (data.get("operation") === "extraRoster" || data.get("operation") === "guardianRoster") {
    rawData.studentIds = data.getAll("studentIds");
  }
  const parsed = commands.safeParse(rawData);
  if (!parsed.success) return { ok: false, message: "Periksa isian yang kosong, terlalu panjang, atau tidak valid." };

  try {
    const message = await db.$transaction((tx) => applyCommand(tx, parsed.data), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    revalidatePath("/", "layout");
    revalidatePath("/admin/master");
    revalidatePath("/ekstra");
    revalidatePath("/pembinaan");
    revalidatePath("/portfolio");
    revalidatePath("/asrama");
    return { ok: true, message: typeof message === "string" ? message : "Data berhasil disimpan." };
  } catch (error) {
    if (error instanceof InputError) return { ok: false, message: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return { ok: false, message: "Data sudah ada. Cek NIS, nama kelompok, atau status periode." };
      if (error.code === "P2003" || error.code === "P2025") {
        return { ok: false, message: "Data sudah berubah atau pilihan berasal dari semester lain. Muat ulang halaman." };
      }
      if (error.code === "P2034") return { ok: false, message: "Ada pembaruan bersamaan. Muat ulang halaman dan coba lagi." };
    }
    console.error("Gagal menyimpan master data:", error);
    return { ok: false, message: "Data belum tersimpan. Coba lagi atau hubungi admin teknis." };
  }

}
