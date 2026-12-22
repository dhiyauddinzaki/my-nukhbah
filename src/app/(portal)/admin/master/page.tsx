import Link from "next/link";
import { notFound } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { CalendarDays, Filter, GraduationCap, ImagePlus, Pencil, Share2, SlidersHorizontal, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { APP_CONFIG } from "@/config/constants";
import { Field, Hidden, Select, card } from "@/features/academic/master-fields";
import { MasterForm } from "@/features/academic/master-form";
import { GroupPanel } from "@/features/academic/master-groups";
import { ExtraGroupPanel } from "@/features/academic/extra-groups";
import { getActiveSemester, semesterLabel } from "@/features/academic/period";
import { AssignmentForm, StudentForm } from "@/features/academic/student-forms";
import { buildAcademicPeriodMessage, getWhatsAppShareUrl } from "@/features/whatsapp/messages";
import { PortfolioMediaForm } from "@/features/portfolio/media-form";
import { requireProfile } from "@/features/auth/session";
import { db } from "@/lib/db";

const pageSize = 20;
const route = "/admin/master";

export default async function MasterPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if ((await requireProfile()).role !== "ADMIN") notFound();

  const {
    semester: selected,
    q,
    page,
    sort,
    room: roomFilter,
    classroom: classroomFilter,
    halaqah: halaqahFilter,
    tab: tabParam,
    selectedStudent: selectedStudentParam,
  } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 120) : "";
  const sortValue = sort === "name-desc" ? "name-desc" : sort === "nis-asc" ? "nis-asc" : sort === "nis-desc" ? "nis-desc" : "name-asc";
  const roomIdFilter = typeof roomFilter === "string" ? roomFilter : "";
  const classroomIdFilter = typeof classroomFilter === "string" ? classroomFilter : "";
  const halaqahIdFilter = typeof halaqahFilter === "string" ? halaqahFilter : "";
  const activeTab = typeof tabParam === "string" && ["santri", "kelas", "kamar", "halaqah", "tahfizh-intensif", "tahsin-ummi"].includes(tabParam)
    ? tabParam as "santri" | "kelas" | "kamar" | "halaqah" | "tahfizh-intensif" | "tahsin-ummi"
    : "santri";
  const requestedPage = typeof page === "string" ? Number(page) : 1;
  const [periods, active] = await Promise.all([
    db.semester.findMany({ include: { academicYear: true }, orderBy: { startDate: "desc" } }),
    getActiveSemester(),
  ]);

  const current = selected === undefined || selected === ""
    ? active ?? periods.find((period) => period.academicYearId === periods[0]?.academicYearId && period.name === "GANJIL") ?? periods[0]
    : periods.find(({ id }) => z.uuid().safeParse(selected).success && id === selected);
  if (selected && !current) notFound();

  const semesterId = current?.id;
  const editable = !!active && semesterId === active.id;
  const enrollmentFilter = semesterId ? { semesterId } : undefined;
  const hasEnrollmentFilters = !!enrollmentFilter && (
    !editable || !!roomIdFilter || !!classroomIdFilter || !!halaqahIdFilter
  );
  const where: Prisma.StudentWhereInput = {
    ...(query && {
      OR: [
        { nis: { contains: query, mode: "insensitive" } },
        { fullName: { contains: query, mode: "insensitive" } },
      ],
    }),
    ...(hasEnrollmentFilters ? {
      enrollments: {
        some: {
          semesterId,
          ...(roomIdFilter ? { roomId: roomIdFilter } : {}),
          ...(classroomIdFilter ? { classroomId: classroomIdFilter } : {}),
          ...(halaqahIdFilter ? { halaqahId: halaqahIdFilter } : {}),
        },
      },
    } : {}),
  };
  const [total, classrooms, rooms, halaqahs, staff, extraGroups, extraStudents, guardians, guardianLinks, signers, archivedClassrooms, archivedRooms, archivedHalaqahs, placedCount] = await Promise.all([
    db.student.count({ where }),
    semesterId ? db.classroom.findMany({ where: { semesterId }, orderBy: { name: "asc" } }) : [],
    semesterId ? db.room.findMany({ where: { semesterId }, include: { supervisor: { select: { id: true, displayName: true } } }, orderBy: { name: "asc" } }) : [],
    semesterId ? db.halaqah.findMany({ where: { semesterId }, include: { teacher: { select: { id: true, displayName: true } } }, orderBy: { name: "asc" } }) : [],
    editable ? db.profile.findMany({
      where: { role: "MUSYRIF", isActive: true },
      select: { id: true, displayName: true },
      orderBy: { displayName: "asc" },
    }) : [],
    semesterId ? db.extraHalaqah.findMany({
      where: { semesterId },
      include: {
        teacher: { select: { id: true, displayName: true } },
        members: { include: { student: { select: { id: true, nis: true, fullName: true } } } },
      },
      orderBy: [{ program: "asc" }, { name: "asc" }],
    }) : [],
    db.student.findMany({
      select: { id: true, nis: true, fullName: true },
      orderBy: [{ fullName: "asc" }, { id: "asc" }],
      take: 2000,
    }),
    db.profile.findMany({
      where: { role: "WALI_SANTRI", isActive: true },
      select: { id: true, displayName: true },
      orderBy: { displayName: "asc" },
    }),
    db.guardianStudent.findMany({
      where: { isActive: true },
      select: { guardianId: true, studentId: true },
    }),
    db.profile.findMany({
      where: { role: { in: ["MUSYRIF", "KEPALA_ASRAMA"] }, isActive: true },
      select: { id: true, displayName: true, role: true, signaturePath: true },
      orderBy: { displayName: "asc" },
    }),
    active ? db.classroom.findMany({
      where: { semester: { closedAt: { not: null } } },
      include: { semester: { include: { academicYear: true } }, _count: { select: { enrollments: true } } },
      orderBy: { name: "asc" },
    }) : [],
    active ? db.room.findMany({
      where: { semester: { closedAt: { not: null } } },
      include: { semester: { include: { academicYear: true } }, _count: { select: { enrollments: true } } },
      orderBy: { name: "asc" },
    }) : [],
    active ? db.halaqah.findMany({
      where: { semester: { closedAt: { not: null } } },
      include: { semester: { include: { academicYear: true } }, _count: { select: { enrollments: true } } },
      orderBy: { name: "asc" },
    }) : [],
    semesterId ? db.student.count({
      where: {
        ...where,
        enrollments: { some: { semesterId } },
      },
    }) : 0,
  ]);
  const archivedGroups = [
    ...archivedClassrooms.map((group) => ({
      value: `${group.semesterId}|classroom|${group.id}`,
      label: `${group.semester.academicYear.name} · ${semesterLabel[group.semester.name]} · Kelas ${group.name} (${group._count.enrollments} santri)`,
    })),
    ...archivedRooms.map((group) => ({
      value: `${group.semesterId}|room|${group.id}`,
      label: `${group.semester.academicYear.name} · ${semesterLabel[group.semester.name]} · Kamar ${group.name} (${group._count.enrollments} santri)`,
    })),
    ...archivedHalaqahs.map((group) => ({
      value: `${group.semesterId}|halaqah|${group.id}`,
      label: `${group.semester.academicYear.name} · ${semesterLabel[group.semester.name]} · Halaqah ${group.name} (${group._count.enrollments} santri)`,
    })),
  ].sort((left, right) => left.label.localeCompare(right.label, "id"));
  const formatAcademicDate = (date: Date) => new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  const activeShareUrl = active ? getWhatsAppShareUrl(buildAcademicPeriodMessage({
    pesantrenName: APP_CONFIG.pesantrenName,
    academicYear: active.academicYear.name,
    semester: semesterLabel[active.name],
    dateRange: `${formatAcademicDate(active.startDate)} – ${formatAcademicDate(active.endDate)}`,
  })) : null;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const pageNumber = Number.isSafeInteger(requestedPage) ? Math.min(lastPage, Math.max(1, requestedPage)) : 1;
  const students = await db.student.findMany({
    where,
    orderBy: sortValue === "name-desc"
      ? [{ fullName: "desc" }, { id: "asc" }]
      : sortValue === "nis-asc"
        ? [{ nis: "asc" }, { fullName: "asc" }]
        : sortValue === "nis-desc"
          ? [{ nis: "desc" }, { fullName: "asc" }]
          : [{ fullName: "asc" }, { id: "asc" }],
    skip: (pageNumber - 1) * pageSize,
    take: pageSize,
    include: {
      enrollments: {
        where: semesterId ? { semesterId } : { OR: [] },
        include: { classroom: true, room: true, halaqah: true },
      },
      extraAssignments: {
        where: semesterId ? { semesterId } : { OR: [] },
        include: { group: true },
      },
    },
  });
  const selectedStudent = typeof selectedStudentParam === "string"
    ? students.find((student) => student.id === selectedStudentParam) ?? null
    : null;
  const selectedAssignment = selectedStudent?.enrollments[0];
  const selectedExtraAssignment = selectedStudent?.extraAssignments[0];

  function pageLink(target: number) {
    return route + "?" + new URLSearchParams({
      semester: semesterId ?? "",
      q: query,
      sort: sortValue,
      room: roomIdFilter,
      classroom: classroomIdFilter,
      halaqah: halaqahIdFilter,
      tab: "santri",
      selectedStudent: typeof selectedStudentParam === "string" ? selectedStudentParam : "",
      page: String(target),
    });
  }

  function tabLink(tab: typeof activeTab, studentId?: string | null) {
    return route + "?" + new URLSearchParams({
      semester: semesterId ?? "",
      q: query,
      sort: sortValue,
      room: roomIdFilter,
      classroom: classroomIdFilter,
      halaqah: halaqahIdFilter,
      tab,
      selectedStudent: studentId === null ? "" : studentId ?? selectedStudent?.id ?? "",
    });
  }

  return (
    <div className="space-y-5">
      <header className="master-header">
        <div>
          <Link href="/admin" className="master-back">← Dashboard Admin</Link>
          <p className="eyebrow master-eyebrow">Data pokok pesantren</p>
          <h1 className="serif master-title">Master Data</h1>
          <p className="master-description">Kelola santri, kelas, kamar, halaqah, dan periode akademik.</p>
        </div>
        <div className="row g8 wrap">
          <Button asChild variant="outline"><Link href="#santri-list"><UsersRound className="size-4" aria-hidden />Daftar santri</Link></Button>
          {editable && <Button asChild><Link href="#santri-list"><Pencil className="size-4" aria-hidden />Kelola penempatan</Link></Button>}
        </div>
      </header>
      <div className="grid c4 g16 master-stat-grid">
        <article className="card p20 row g12 tone-teal">
          <span className="ibox"><UsersRound className="size-5" aria-hidden /></span>
          <div><p className="stat-n tnum" style={{ fontSize: "28px" }}>{total}</p><p className="t12 muted w6">Total santri</p></div>
        </article>
        <article className="card p20 row g12 tone-emerald">
          <span className="ibox"><Pencil className="size-5" aria-hidden /></span>
          <div><p className="stat-n tnum" style={{ fontSize: "28px" }}>{placedCount}</p><p className="t12 muted w6">Sudah ditempatkan</p></div>
        </article>
        <article className="card p20 row g12 tone-rose">
          <span className="ibox"><SlidersHorizontal className="size-5" aria-hidden /></span>
          <div><p className="stat-n tnum" style={{ fontSize: "28px" }}>{Math.max(0, total - placedCount)}</p><p className="t12 muted w6">Belum ditempatkan</p></div>
        </article>
        <article className="card p20 row g12 tone-amber">
          <span className="ibox"><CalendarDays className="size-5" aria-hidden /></span>
          <div><p className="w8 t16">{current?.academicYear.name ?? "—"}</p><p className="t12 muted w6">{current ? `${semesterLabel[current.name]} · ${editable ? "aktif" : "periode"}` : "Belum ada periode"}</p></div>
        </article>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section id="santri-list" className={card}>
          <SectionHeading icon={CalendarDays} tone="indigo" title="Tahun ajaran dan semester" />
          {periods.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada tahun ajaran.</p> : (
            <>
              <form action={route} method="get" className="flex flex-wrap items-end gap-2">
                <Select label="Periode yang ditampilkan" name="semester" defaultValue={semesterId}>
                  {periods.map((period) => (
                    <option key={period.id} value={period.id}>
                      {period.academicYear.name} · {semesterLabel[period.name]}{period.closedAt ? " (arsip)" : period.id === active?.id ? " (aktif)" : " (belum aktif)"}
                    </option>
                  ))}
                </Select>
                <Button type="submit" variant="outline">Tampilkan</Button>
              </form>
              {current && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {current.startDate.toISOString().slice(0, 10)} – {current.endDate.toISOString().slice(0, 10)}
                    {" · "}{editable ? "Aktif" : current.closedAt ? "Arsip · hanya lihat" : "Belum aktif"}
                  </p>
                  {active && current.id === active.id && activeShareUrl && (
                    <div className="space-y-1">
                      <Button asChild variant="outline">
                        <a href={activeShareUrl} target="_blank" rel="noopener noreferrer">
                          <Share2 className="size-4" aria-hidden />Bagikan info periode
                        </a>
                      </Button>
                      <p className="text-xs text-muted-foreground">Teks WhatsApp disiapkan untuk dibagikan manual; tidak dikirim otomatis.</p>
                    </div>
                  )}
                </div>
              )}
              {current && semesterId && !current.isActive && !current.closedAt && (
                <MasterForm label={active ? "Aktifkan & arsipkan periode berjalan" : "Aktifkan semester ini"}>
                  <Hidden name="operation" value="activate" />
                  <Hidden name="semesterId" value={semesterId} />
                  <p className="text-sm text-muted-foreground sm:col-span-2">
                    {active
                      ? `Periode aktif ${active.academicYear.name} · ${semesterLabel[active.name]} akan diarsipkan. Riwayat dan jurnalnya tetap tersimpan, tetapi tidak dapat diedit.`
                      : "Aktivasi periode ini membuka pengelolaan kelompok dan penempatan santri."}
                  </p>
                  <label className="flex items-start gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" name="confirmActivation" value="true" required className="mt-1 accent-teal-700" />
                    <span>Saya memahami perubahan periode ini dan arsip lama akan tetap tersimpan.</span>
                  </label>
                </MasterForm>
              )}
            </>
          )}
        </section>
        <section className={`${card} lg:col-span-2`}>
          <SectionHeading
            icon={ImagePlus}
            tone="sky"
            title="Pusat Data Media"
            description="Kelola foto santri dan tanda tangan dalam penyimpanan privat. Format JPG, PNG, atau WebP, maksimal 15 MB."
          />
          {signers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada Murabbi, Muhaffizh, atau Kepala Asrama aktif.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {signers.map((signer) => (
                <details key={signer.id} className="rounded-xl border border-border bg-muted/20 p-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 py-1.5">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{signer.displayName}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {signer.role === "KEPALA_ASRAMA" ? "Kepala Asrama" : "Murabbi / Muhaffizh"} · {signer.signaturePath ? "TTD tersedia" : "TTD belum ada"}
                      </span>
                    </span>
                    <span className="rounded-lg border border-border bg-card px-2 py-1 text-xs font-bold text-teal-700">Ubah</span>
                  </summary>
                  <div className="mt-2 border-t border-border pt-2">
                    <PortfolioMediaForm kind="profileSignature" targetId={signer.id} label="Gambar TTD" />
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
        <section className={card}>
          <SectionHeading icon={CalendarDays} tone="teal" title="Tambah tahun ajaran" />
          <MasterForm label="Buat tahun ajaran" resetOnSuccess>
            <Hidden name="operation" value="year" />
            <Field label="Nama tahun ajaran" name="name" placeholder="2026/2027" pattern="[0-9]{4}/[0-9]{4}" maxLength={9} required />
            <Field label="Awal semester Ganjil" name="startDate" type="date" required />
            <Field label="Akhir semester Ganjil" name="oddEnd" type="date" required />
            <Field label="Akhir semester Genap" name="endDate" type="date" required />
          </MasterForm>
        </section>
      </div>
      {editable && (
        <section className={card}>
          <SectionHeading
            icon={UsersRound}
            tone="amber"
            title="Naik kelas / pindah kelompok massal"
            description="Pilih satu kelas, kamar, atau halaqah dari semester arsip, lalu tetapkan kelompok tujuan untuk seluruh anggotanya. Data lama tidak diubah; santri yang sudah memiliki penempatan di semester aktif akan dilewati."
          />
          {archivedGroups.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada kelompok dari semester yang diarsipkan untuk dipindahkan.</p>
          ) : !classrooms.length && !rooms.length && !halaqahs.length ? (
            <p className="text-sm text-muted-foreground">Buat kelompok di semester aktif sebelum memindahkan penempatan santri.</p>
          ) : (
            <MasterForm label="Terapkan penempatan massal">
              <Hidden name="operation" value="bulkEnroll" />
              <Select label="Kelompok asal · satu kelompok per proses" name="sourceSelection" defaultValue="" required>
                <option value="" disabled>Pilih kelompok dari arsip</option>
                {archivedGroups.map((group) => <option key={group.value} value={group.value}>{group.label}</option>)}
              </Select>
              <Select label="Kelas tujuan" name="classroomId" defaultValue="">
                <option value="">Belum ditentukan</option>
                {classrooms.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </Select>
              <Select label="Kamar tujuan" name="roomId" defaultValue="">
                <option value="">Belum ditentukan</option>
                {rooms.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </Select>
              <Select label="Halaqah tujuan" name="halaqahId" defaultValue="">
                <option value="">Belum ditentukan</option>
                {halaqahs.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </Select>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Pilih setidaknya satu kelompok tujuan. Untuk mengubah penempatan yang sudah terisi, gunakan ikon edit pada daftar santri.
              </p>
            </MasterForm>
          )}
        </section>
      )}
      <section className={card}>
        <SectionHeading
          icon={UsersRound}
          tone="sky"
          title="Akses portfolio wali"
          description="Kaitkan akun Wali Santri dengan anaknya. Setiap penyimpanan mengganti daftar aktif untuk wali yang dipilih."
        />
        {guardians.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada profil Wali Santri aktif. Buat profil dengan role WALI_SANTRI terlebih dahulu.</p>
        ) : extraStudents.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada data santri untuk ditautkan.</p>
        ) : (
          <div className="space-y-4">
            {guardians.map((guardian) => (
              <details key={guardian.id} className="rounded-xl border border-border p-3">
                <summary className="cursor-pointer font-semibold">{guardian.displayName}</summary>
                <div className="pt-3">
                  <MasterForm label="Simpan relasi wali–santri">
                    <Hidden name="operation" value="guardianRoster" />
                    <Hidden name="guardianId" value={guardian.id} />
                    <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
                      Santri yang dapat dilihat
                      <select
                        name="studentIds"
                        multiple
                        defaultValue={guardianLinks
                          .filter((link) => link.guardianId === guardian.id)
                          .map((link) => link.studentId)}
                        size={Math.min(10, Math.max(4, extraStudents.length))}
                        className="min-h-28 rounded-xl border border-border bg-background px-3 py-2 text-sm"
                      >
                        {extraStudents.map((student) => (
                          <option
                            key={student.id}
                            value={student.id}
                          >
                            {student.fullName} · NIS {student.nis}
                          </option>
                        ))}
                      </select>
                      <span className="text-xs font-normal text-muted-foreground">
                        Gunakan Ctrl (Windows) atau Command (Mac) untuk memilih beberapa santri. Simpan mengganti daftar aktif.
                      </span>
                    </label>
                  </MasterForm>
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
      <section id="santri-list" className="master-data-section">
        <nav className="tabs master-tabs" aria-label="Jenis data master">
          {[
            ["santri", "Santri"],
            ["kelas", "Kelas"],
            ["kamar", "Kamar"],
            ["halaqah", "Halaqah"],
            ["tahfizh-intensif", "Tahfizh Intensif"],
            ["tahsin-ummi", "Tahsin UMMI"],
          ].map(([tab, label]) => (
            <Link key={tab} href={tabLink(tab as typeof activeTab)} className={`tab ${activeTab === tab ? "on" : ""}`} aria-current={activeTab === tab ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>

        {activeTab !== "santri" && (
          <div className="master-group-content">
            {activeTab === "kelas" && semesterId && <GroupPanel kind="classroom" groups={classrooms} {...{ semesterId, staff, editable }} />}
            {activeTab === "kamar" && semesterId && <GroupPanel kind="room" groups={rooms.map((room) => ({ ...room, staff: room.supervisor }))} {...{ semesterId, staff, editable }} />}
            {activeTab === "halaqah" && semesterId && <GroupPanel kind="halaqah" groups={halaqahs.map((halaqah) => ({ ...halaqah, staff: halaqah.teacher }))} {...{ semesterId, staff, editable }} />}
            {activeTab === "tahfizh-intensif" && semesterId && (
              <ExtraGroupPanel semesterId={semesterId} program="TAHFIZH_INTENSIF"
                groups={extraGroups.filter((group) => group.program === "TAHFIZH_INTENSIF")}
                staff={staff} students={extraStudents} editable={editable} />
            )}
            {activeTab === "tahsin-ummi" && semesterId && (
              <ExtraGroupPanel semesterId={semesterId} program="TAHSIN_UMMI"
                groups={extraGroups.filter((group) => group.program === "TAHSIN_UMMI")}
                staff={staff} students={extraStudents} editable={editable} />
            )}
          </div>
        )}

        {activeTab === "santri" && (
          <div className="master-table-layout">
            <section className="master-table-card">
              <div className="master-table-heading">
                <div><p className="eyebrow master-eyebrow">Daftar santri</p><h2 className="serif t24 w6">Santri dan penempatan · {total}</h2></div>
              </div>
        {(editable || !semesterId) && (
          <details>
            <summary className="cursor-pointer py-2 text-sm font-semibold">Tambah santri</summary>
            <StudentForm />
          </details>
        )}
        <details open={!!(query || sortValue !== "name-asc" || roomIdFilter || classroomIdFilter || halaqahIdFilter)} className="rounded-xl border border-border p-3">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl bg-teal-100/80 px-3 py-2 text-sm font-bold dark:bg-teal-950/55">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white/75 text-teal-800 dark:bg-teal-900/70 dark:text-teal-100"><SlidersHorizontal className="size-4" aria-hidden /></span>
            Cari, sort, & filter
          </summary>
          <form action={route} method="get" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <Hidden name="semester" value={semesterId ?? ""} />
            <Hidden name="tab" value="santri" />
            <label className="grid gap-1 text-xs font-semibold sm:col-span-2 lg:col-span-1">
              Cari nama atau NIS
              <div className="flex gap-2">
                <input name="q" type="search" placeholder="Nama atau NIS" defaultValue={query} maxLength={120} className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
              </div>
            </label>
            <Select label="Urutkan" name="sort" defaultValue={sortValue}>
              <option value="name-asc">Nama A–Z</option>
              <option value="name-desc">Nama Z–A</option>
              <option value="nis-asc">NIS kecil–besar</option>
              <option value="nis-desc">NIS besar–kecil</option>
            </Select>
            <Select label="Filter kelas" name="classroom" defaultValue={classroomIdFilter}>
              <option value="">Semua kelas</option>
              {classrooms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <Select label="Filter kamar" name="room" defaultValue={roomIdFilter}>
              <option value="">Semua kamar</option>
              {rooms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <Select label="Filter halaqah" name="halaqah" defaultValue={halaqahIdFilter}>
              <option value="">Semua halaqah</option>
              {halaqahs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
              <Button type="submit" variant="outline" className="min-h-10"><Filter className="size-4" />Terapkan</Button>
              <Button asChild variant="outline" className="min-h-10">
                <Link href={semesterId ? `${route}?semester=${semesterId}&tab=santri` : `${route}?tab=santri`}>Reset</Link>
              </Button>
            </div>
          </form>
        </details>
        {students.length === 0 && <p className="text-sm text-muted-foreground">Belum ada santri untuk ditampilkan.</p>}
        <div className="master-table-wrap">
          <table className="tbl master-table">
            <thead>
              <tr><th><input type="checkbox" aria-label="Pilih semua santri" /></th><th>Santri</th><th>NIS</th><th>Kelas</th><th>Kamar</th><th>Halaqah</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {students.map((student) => {
                const assignment = student.enrollments[0];
                const extraAssignment = student.extraAssignments[0];
                const isSelected = selectedStudent?.id === student.id;
                return (
                  <tr key={student.id} className={isSelected ? "sel" : undefined}>
                    <td><input type="checkbox" aria-label={`Pilih ${student.fullName}`} /></td>
                    <td>
                      <Link href={tabLink("santri", student.id)} className="master-student-link">
                        <span className="av sm tone-teal">{student.fullName.split(" ").map((word) => word[0]).join("").slice(0, 2)}</span>
                        <span className="w7">{student.fullName}</span>
                      </Link>
                    </td>
                    <td className="tnum">{student.nis}</td>
                    <td>{assignment?.classroom?.name ?? "—"}</td>
                    <td>{assignment?.room?.name ?? "—"}</td>
                    <td>{assignment?.halaqah?.name ?? extraAssignment?.group.name ?? "—"}</td>
                    <td>
                      <span className={`badge ${assignment?.classroomId && assignment.roomId && assignment.halaqahId ? "tone-emerald" : assignment ? "tone-amber" : "tone-rose"}`}>
                        {assignment?.classroomId && assignment.roomId && assignment.halaqahId ? "Ditempatkan" : assignment ? "Sebagian" : "Belum ditempatkan"}
                      </span>
                    </td>
                    <td><Link href={tabLink("santri", student.id)} aria-label={`Edit ${student.fullName}`}><Pencil className="size-4 muted" aria-hidden /></Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {lastPage > 1 && (
          <nav aria-label="Halaman daftar santri" className="flex flex-wrap items-center gap-3 text-sm">
            {pageNumber > 1 && <Button variant="outline" asChild><Link href={pageLink(pageNumber - 1)}>Sebelumnya</Link></Button>}
            <span>Halaman {pageNumber} dari {lastPage}</span>
            {pageNumber < lastPage && <Button variant="outline" asChild><Link href={pageLink(pageNumber + 1)}>Berikutnya</Link></Button>}
          </nav>
        )}
            </section>

            {selectedStudent && (
              <aside className="master-placement-card">
                <div className="master-placement-header">
                  <div><p className="eyebrow master-eyebrow">Edit / penempatan</p><h2 className="serif t20 w6">Penempatan santri</h2></div>
                  <Link href={tabLink("santri", null)} aria-label="Tutup form penempatan" className="master-close">×</Link>
                </div>
                <div className="master-selected-student">
                  <span className="av tone-indigo">{selectedStudent.fullName.split(" ").map((word) => word[0]).join("").slice(0, 2)}</span>
                  <div><p className="w7">{selectedStudent.fullName}</p><p className="t12 muted">NIS {selectedStudent.nis}</p></div>
                </div>
                <div className="master-extra-program">
                  <span className="label">Program ekstra</span>
                  <div className="row g8 wrap">
                    {selectedExtraAssignment ? (
                      <span className={`chip on ${selectedExtraAssignment.group.program === "TAHFIZH_INTENSIF" ? "tone-amber" : "tone-sky"}`}>
                        {selectedExtraAssignment.group.program === "TAHFIZH_INTENSIF" ? "Tahfizh Intensif" : "Tahsin UMMI"}
                      </span>
                    ) : <span className="chip">Belum dipilih</span>}
                  </div>
                </div>
                {(editable || !semesterId) ? (
                  <div className="master-placement-forms">
                    <StudentForm student={selectedStudent} />
                    {semesterId && editable && (
                      <AssignmentForm
                        studentId={selectedStudent.id}
                        semesterId={semesterId}
                        assignment={selectedAssignment}
                        classrooms={classrooms}
                        rooms={rooms}
                        halaqahs={halaqahs}
                      />
                    )}
                    <div className="master-photo-form">
                      <p className="t12 muted">Foto santri · {selectedStudent.portraitPath ? "tersedia" : "belum diunggah"}</p>
                      <PortfolioMediaForm kind="studentPortrait" targetId={selectedStudent.id} label="Pilih foto" />
                    </div>
                  </div>
                ) : (
                  <p className="master-empty">Periode ini hanya dapat dilihat.</p>
                )}
              </aside>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
