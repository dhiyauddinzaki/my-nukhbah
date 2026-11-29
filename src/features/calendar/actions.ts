"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile } from "@/features/auth/session";
import { academicEventCategoryValues } from "@/features/calendar/constants";
import { db } from "@/lib/db";

const eventSchema = z.object({
  eventId: z.union([z.literal(""), z.uuid()]),
  academicYearId: z.uuid(),
  title: z.string().trim().min(2).max(160),
  details: z.string().trim().max(1200),
  category: z.enum(academicEventCategoryValues),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  location: z.string().trim().max(160),
  isPublished: z.boolean(),
});

export type CalendarActionState = { ok: boolean; message: string };

function parseDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export async function saveAcademicEvent(
  _previousState: CalendarActionState,
  formData: FormData,
): Promise<CalendarActionState> {
  const profile = await getActiveProfile();
  if (!profile || profile.role !== "ADMIN") {
    return { ok: false, message: "Hanya Admin yang dapat mengelola agenda akademik." };
  }

  const parsed = eventSchema.safeParse({
    eventId: formData.get("eventId") ?? "",
    academicYearId: formData.get("academicYearId"),
    title: formData.get("title"),
    details: formData.get("details") ?? "",
    category: formData.get("category"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    location: formData.get("location") ?? "",
    isPublished: formData.get("isPublished") === "on",
  });
  if (!parsed.success) {
    return { ok: false, message: "Periksa kembali judul, kategori, tanggal, dan batas karakter." };
  }

  const startDate = parseDate(parsed.data.startDate);
  const endDate = parseDate(parsed.data.endDate);
  if (!startDate || !endDate || endDate < startDate) {
    return { ok: false, message: "Tanggal akhir harus sama dengan atau sesudah tanggal mulai." };
  }

  const academicYear = await db.academicYear.findUnique({
    where: { id: parsed.data.academicYearId },
    select: { id: true },
  });
  if (!academicYear) return { ok: false, message: "Tahun ajaran yang dipilih tidak ditemukan." };

  const data = {
    title: parsed.data.title,
    details: parsed.data.details || null,
    category: parsed.data.category,
    startDate,
    endDate,
    location: parsed.data.location || null,
    isPublished: parsed.data.isPublished,
    updatedById: profile.id,
  };

  try {
    if (parsed.data.eventId) {
      const result = await db.academicCalendarEvent.updateMany({
        where: { id: parsed.data.eventId, academicYearId: academicYear.id },
        data,
      });
      if (result.count === 0) return { ok: false, message: "Agenda tidak ditemukan pada tahun ajaran ini." };
    } else {
      await db.academicCalendarEvent.create({
        data: { ...data, academicYearId: academicYear.id, createdById: profile.id },
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return { ok: false, message: "Tabel kalender belum tersedia. Terapkan migrasi kalender pada database development." };
    }
    console.error("Gagal menyimpan agenda akademik:", error);
    return { ok: false, message: "Agenda belum tersimpan. Coba lagi atau hubungi Admin teknis." };
  }

  revalidatePath("/kalender");
  return { ok: true, message: "Agenda akademik tersimpan." };
}
