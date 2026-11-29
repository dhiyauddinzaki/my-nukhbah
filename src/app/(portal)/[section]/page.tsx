import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, CalendarDays, Construction, GraduationCap, House, UsersRound } from "lucide-react";
import { MosqueHeaderScene } from "@/components/mosque-header-scene";
import { Button } from "@/components/ui/button";
import { FloatingSummary } from "@/components/ui/floating-summary";
import { SectionHeading } from "@/components/ui/section-heading";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { APP_CONFIG } from "@/config/constants";
import { canAccess, sections, type Section } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { db } from "@/lib/db";

const plannedContent: Record<Section, string[]> = {
  admin: [],
  asrama: ["Rekap kegiatan per kamar"],
  pembinaan: ["Jurnal Al-Quran"],
  mutamayyizun: ["Peringkat bulanan per kategori"],
  ekstra: ["Jurnal Tahfizh Intensif", "Jurnal Tahsin UMMI"],
  portfolio: ["Catatan perkembangan bulanan", "Unduh portfolio PDF"],
  kalender: [],
  "rekap-admin": ["Rekap per Murabbi", "Rekap per Muhaffizh", "Grafik keseluruhan"],
};

export default async function SectionPage({ params, searchParams }: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ keluar?: string }>;
}) {
  const profile = await requireProfile();
  const { section } = await params;
  if (!Object.hasOwn(sections, section) || !canAccess(profile.role, section as Section)) notFound();
  const active = section as Section;
  const { keluar } = await searchParams;
  const period = await getActiveSemester();
  const adminCounts = active === "admin"
    ? await Promise.all([
        db.student.count(),
        period ? db.enrollment.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.classroom.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.room.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.halaqah.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
      ])
    : [0, 0, 0, 0, 0];
  const [allStudents, enrolledStudents, classroomCount, roomCount, halaqahCount] = adminCounts;
  const enrollmentProgress = allStudents > 0 ? Math.min(100, Math.round(enrolledStudents / allStudents * 100)) : 0;

  return (
    <>
      {keluar === "gagal" && <p role="alert" className="mb-4 rounded-xl border border-border bg-card p-4 text-sm">Sesi belum berhasil ditutup. Coba keluar kembali.</p>}
      <section className={`mosque-panel relative isolate overflow-hidden rounded-3xl p-6 text-white sm:p-10 ${active === "admin" ? "pb-16 sm:pb-20" : ""}`}>
        <MosqueHeaderScene />
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.16em] text-teal-200">{APP_CONFIG.name}</p>
        <h1 className="max-w-[85%] text-3xl font-bold tracking-tight sm:text-5xl">{sections[active].title}</h1>
        <p className="mt-5 flex items-center gap-2 text-sm text-slate-100">
          <CalendarDays className="size-4 shrink-0" aria-hidden />{period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
        </p>
      </section>
      {active === "admin" && (
        <FloatingSummary
          title="Master data semester aktif"
          description={period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
          icon={CalendarDays}
          tone="indigo"
          items={[
            {
              label: "Santri ditempatkan",
              value: `${enrolledStudents}/${allStudents}`,
              note: "Penempatan pada semester aktif",
              icon: UsersRound,
              tone: "teal",
              progress: { value: enrollmentProgress, label: `${enrollmentProgress}% dari data santri` },
            },
            { label: "Kelas", value: classroomCount, icon: GraduationCap, tone: "indigo" },
            { label: "Kamar", value: roomCount, icon: House, tone: "amber" },
            { label: "Halaqah", value: halaqahCount, icon: BookOpen, tone: "emerald" },
          ]}
        >
          <Button asChild className="min-h-9 px-3 text-xs"><Link href="/admin/master">Kelola master data</Link></Button>
        </FloatingSummary>
      )}
      {plannedContent[active].length > 0 && <section className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
        <SectionHeading icon={Construction} tone="amber" title="Modul dalam pengembangan" />
        <ul className="mt-4 divide-y divide-border text-sm text-muted-foreground">
          {plannedContent[active].map((item) => <li key={item} className="py-3">{item}</li>)}
        </ul>
      </section>}
    </>
  );
}
