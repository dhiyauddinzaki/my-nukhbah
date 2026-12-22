import Link from "next/link";
import { notFound } from "next/navigation";
import type { ExtraProgram } from "@prisma/client";
import { ArrowRight, BookOpen, CalendarDays, Construction, GraduationCap, House, Info, Plus, Sparkles, TrendingUp, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { APP_CONFIG } from "@/config/constants";
import { canAccess, sections, type Section } from "@/features/auth/permissions";
import { requireProfile } from "@/features/auth/session";
import { db } from "@/lib/db";
import { extraPrograms } from "@/features/extras/constants";
import { getWeekStart } from "@/features/extras/week";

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

type ExtraGroupCount = { program: ExtraProgram; _count: { members: number } };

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
  const dashboardWeekStart = getWeekStart(new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: APP_CONFIG.timeZone }).format(new Date())}T00:00:00.000Z`));
  const adminCounts = active === "admin"
    ? await Promise.all([
        db.student.count(),
        period ? db.enrollment.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.classroom.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.room.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.halaqah.count({ where: { semesterId: period.id } }) : Promise.resolve(0),
        period ? db.extraHalaqah.findMany({
          where: { semesterId: period.id },
          select: { program: true, _count: { select: { members: true } } },
        }) : Promise.resolve([]),
        period ? db.tahfizhIntensiveEntry.count({
          where: { semesterId: period.id, weekStartDate: dashboardWeekStart },
        }) : Promise.resolve(0),
        period ? db.ummiWeeklyEntry.count({
          where: { semesterId: period.id, weekStartDate: dashboardWeekStart },
        }) : Promise.resolve(0),
      ] as const)
    : [0, 0, 0, 0, 0, [] as ExtraGroupCount[], 0, 0] as const;
  const [allStudents, enrolledStudents, classroomCount, roomCount, halaqahCount, extraGroups, intensiveEntries, ummiEntries] = adminCounts;
  const enrollmentProgress = allStudents > 0 ? Math.min(100, Math.round(enrolledStudents / allStudents * 100)) : 0;
  const extraProgramStats = extraPrograms.map((program) => {
    const groups = extraGroups.filter((group) => group.program === program.value);
    const students = groups.reduce((total, group) => total + group._count.members, 0);
    const entries = program.value === "TAHFIZH_INTENSIF" ? intensiveEntries : ummiEntries;
    const expectedEntries = students * (program.value === "TAHFIZH_INTENSIF" ? 3 : 2);
    return {
      ...program,
      groups: groups.length,
      students,
      entries,
      expectedEntries,
      progress: expectedEntries ? Math.min(100, Math.round(entries / expectedEntries * 100)) : 0,
    };
  });

  return (
    <>
      {keluar === "gagal" && <p role="alert" className="mb-4 rounded-xl border border-border bg-card p-4 text-sm">Sesi belum berhasil ditutup. Coba keluar kembali.</p>}
      {active === "admin" ? (
        <>
          <section className="hero">
            <p className="eyebrow" style={{ color: "#a9e4dc" }}>{APP_CONFIG.name}</p>
            <h1 className="serif" style={{ fontSize: "40px", maxWidth: "760px", marginTop: "12px" }}>Dasbor Admin</h1>
            <p className="row g8" style={{ marginTop: "18px", color: "#d7efe9" }}>
              <CalendarDays className="size-4" aria-hidden />
              {period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
            </p>
          </section>

          <section className="card float p24 col g20">
            <div className="row between top">
              <div className="row g12">
                <span className="ibox tone-indigo"><CalendarDays className="size-5" aria-hidden /></span>
                <div>
                  <h2 className="w8 t18">Master data semester aktif</h2>
                  <p className="muted t13">{period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}</p>
                </div>
              </div>
              <Button asChild size="sm"><Link href="/admin/master">Kelola master data <ArrowRight className="size-4" aria-hidden /></Link></Button>
            </div>
            <div className="grid c4 g16 dashboard-stat-grid">
              <article className="panel tone-teal col g12 dashboard-stat">
                <div className="row between"><span className="ibox sm"><UsersRound className="size-[18px]" aria-hidden /></span><span className="badge">{enrollmentProgress}%</span></div>
                <div><p className="stat-n tnum">{enrolledStudents}<span className="muted" style={{ fontSize: "20px" }}>/{allStudents}</span></p><p className="w6 t13">Santri ditempatkan</p></div>
                <div className="bar"><i style={{ width: `${enrollmentProgress}%` }} /></div>
                <p className="t12 muted">{Math.max(0, allStudents - enrolledStudents)} santri belum punya penempatan</p>
              </article>
              {[
                { label: "Kelas", value: classroomCount, icon: GraduationCap, tone: "indigo", note: "Kelas semester aktif" },
                { label: "Kamar", value: roomCount, icon: House, tone: "amber", note: "Kamar semester aktif" },
                { label: "Halaqah", value: halaqahCount, icon: BookOpen, tone: "emerald", note: "Halaqah semester aktif" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.label} className={`panel tone-${item.tone} col g12 dashboard-stat`}>
                    <span className="ibox sm"><Icon className="size-[18px]" aria-hidden /></span>
                    <div><p className="stat-n tnum">{item.value}</p><p className="w6 t13">{item.label}</p></div>
                    <p className="t12 muted">{item.note}</p>
                  </article>
                );
              })}
            </div>
          </section>

          <div className="dashboard-main-grid">
            <section className="card p24 col g20">
              <div className="row between top">
                <div className="row g12">
                  <span className="ibox tone-violet"><Sparkles className="size-5" aria-hidden /></span>
                  <div><p className="eyebrow" style={{ color: "var(--violet-ink)" }}>Pekan berjalan</p><h2 className="w8 t18">Aktivitas program ekstra</h2></div>
                </div>
                <span className="badge tone-teal">Dihitung dari halaqah aktif</span>
              </div>
              <div className="grid c2 g16 dashboard-program-grid">
                {extraProgramStats.map((program, index) => (
                  <article key={program.value} className={`tone-${index === 0 ? "amber" : "sky"} col g16 dashboard-program`}>
                    <div className="row between">
                      <h3 className="w8 t16" style={{ color: "var(--t-ink)" }}>{program.label}</h3>
                      <span className="ring" style={{ "--p": program.progress, "--s": "64px" } as React.CSSProperties}><b className="tnum t13">{program.progress}%</b></span>
                    </div>
                    <div className="grid c3 g8 ta-c">
                      <div><p className="t11 muted w6">Halaqah</p><p className="w8 t18 tnum">{program.groups}</p></div>
                      <div><p className="t11 muted w6">Santri</p><p className="w8 t18 tnum">{program.students}</p></div>
                      <div><p className="t11 muted w6">Entri pekan ini</p><p className="w8 t18 tnum">{program.entries}/{program.expectedEntries}</p></div>
                    </div>
                    <div><div className="bar lg"><i style={{ width: `${program.progress}%` }} /></div><p className="t12 w6 ta-r dashboard-progress">{program.progress}% kelengkapan input</p></div>
                  </article>
                ))}
              </div>
            </section>

            <section className="card p24 col g16">
              <div className="row g12"><span className="ibox tone-rose"><Info className="size-5" aria-hidden /></span><h2 className="w8 t18">Perlu perhatian</h2></div>
              <div className="dashboard-attention">
                <div className="row g12"><span className="badge tone-rose">{Math.max(0, allStudents - enrolledStudents)}</span><p className="grow t13 w6">Santri belum ditempatkan</p><ArrowRight className="size-4 muted" aria-hidden /></div>
                {extraProgramStats.map((program, index) => (
                  <div key={program.value} className="row g12">
                    <span className={`badge tone-${index === 0 ? "amber" : "sky"}`}>{Math.max(0, program.expectedEntries - program.entries)}</span>
                    <p className="grow t13 w6">Entri {program.label} belum diisi</p><ArrowRight className="size-4 muted" aria-hidden />
                  </div>
                ))}
              </div>
              <div className="orn" />
              <p className="eyebrow muted">Pintasan</p>
              <div className="grid c2 g8">
                <Button asChild variant="soft" size="sm"><Link href="/admin/master"><Plus className="size-4" aria-hidden />Santri</Link></Button>
                <Button asChild variant="soft" size="sm"><Link href="/admin/master"><Plus className="size-4" aria-hidden />Halaqah</Link></Button>
                <Button asChild variant="outline" size="sm"><Link href="/rekap-admin"><TrendingUp className="size-4" aria-hidden />Rekap</Link></Button>
                <Button asChild variant="outline" size="sm"><Link href="/kalender"><CalendarDays className="size-4" aria-hidden />Kalender</Link></Button>
              </div>
            </section>
          </div>
        </>
      ) : (
        <>
          <section className="hero">
            <p className="eyebrow" style={{ color: "#a9e4dc" }}>{APP_CONFIG.name}</p>
            <h1 className="serif" style={{ fontSize: "40px", maxWidth: "760px", marginTop: "12px" }}>{sections[active].title}</h1>
            <p className="row g8" style={{ marginTop: "18px", color: "#d7efe9" }}>
              <CalendarDays className="size-4" aria-hidden />
              {period ? `${period.academicYear.name} · ${semesterLabel[period.name]}` : "Belum ada semester aktif"}
            </p>
          </section>
          {plannedContent[active].length > 0 && (
            <section className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <SectionHeading icon={Construction} tone="amber" title="Modul dalam pengembangan" />
              <ul className="mt-4 divide-y divide-border text-sm text-muted-foreground">
                {plannedContent[active].map((item) => <li key={item} className="py-3">{item}</li>)}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
