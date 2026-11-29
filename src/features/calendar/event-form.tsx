"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { academicEventCategoryLabel, academicEventCategoryValues, type AcademicEventCategoryValue } from "@/features/calendar/constants";
import { saveAcademicEvent, type CalendarActionState } from "./actions";

type EventValues = {
  id: string;
  title: string;
  details: string | null;
  category: AcademicEventCategoryValue;
  startDate: string;
  endDate: string;
  location: string | null;
  isPublished: boolean;
};

const initialState: CalendarActionState = { ok: false, message: "" };
const fieldClass = "min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

export function AcademicEventForm({
  academicYearId,
  academicYearName,
  month,
  event,
}: {
  academicYearId: string;
  academicYearName: string;
  month: string;
  event: EventValues | null;
}) {
  const [state, formAction, pending] = useActionState(saveAcademicEvent, initialState);
  const cancelHref = `/kalender?${new URLSearchParams({ year: academicYearId, month }).toString()}`;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="eventId" value={event?.id ?? ""} />
      <input type="hidden" name="academicYearId" value={academicYearId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
          Nama agenda
          <input name="title" required minLength={2} maxLength={160} defaultValue={event?.title ?? ""} className={fieldClass} placeholder="Contoh: Pembagian rapor semester ganjil" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Kategori
          <select name="category" defaultValue={event?.category ?? "ACADEMIC"} className={fieldClass}>
            {academicEventCategoryValues.map((category) => (
              <option key={category} value={category}>{academicEventCategoryLabel[category]}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Lokasi (opsional)
          <input name="location" maxLength={160} defaultValue={event?.location ?? ""} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Tanggal mulai
          <input name="startDate" type="date" required defaultValue={event?.startDate ?? month + "-01"} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Tanggal selesai
          <input name="endDate" type="date" required defaultValue={event?.endDate ?? month + "-01"} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
          Keterangan (opsional)
          <textarea name="details" maxLength={1200} rows={3} defaultValue={event?.details ?? ""} className={`${fieldClass} min-h-24`} />
        </label>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3 text-sm">
        <input type="checkbox" name="isPublished" defaultChecked={event?.isPublished ?? false} className="mt-1 size-4 accent-primary" />
        <span>
          <span className="block font-semibold">Terbitkan agenda</span>
          <span className="mt-1 block text-xs text-muted-foreground">Agenda terbit terlihat oleh pengguna Kalender, termasuk Wali Santri. Draf hanya terlihat oleh Admin.</span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Menyimpan…" : event ? "Simpan perubahan" : "Simpan agenda"}</Button>
        {event && <Button asChild type="button" variant="outline"><Link href={cancelHref}>Batal mengubah</Link></Button>}
        {state.message && <p role={state.ok ? "status" : "alert"} className="w-full text-sm text-muted-foreground">{state.message}</p>}
      </div>
      <p className="text-xs text-muted-foreground">Tahun ajaran: {academicYearName}. Tanggal akhir tidak boleh mendahului tanggal mulai.</p>
    </form>
  );
}
