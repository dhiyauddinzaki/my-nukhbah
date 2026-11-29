type AbsenceStatus = "S" | "I" | "A";

const absenceStatusLabel: Record<AbsenceStatus, string> = {
  S: "Sakit / UKP",
  I: "Izin di luar pesantren",
  A: "Alpa tanpa keterangan",
};

export function getWhatsAppShareUrl(message: string) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildDailyAbsenceMessage({
  pesantrenName,
  date,
  entries,
}: {
  pesantrenName: string;
  date: string;
  entries: { name: string; room: string; status: AbsenceStatus }[];
}) {
  return [
    "📋 _INFORMASI KEHADIRAN SANTRI_",
    `🕌 _${pesantrenName}_`,
    "━━━━━━━━━━━━━━━━━━",
    `📅 _Tanggal:_ \`\`\`${date}\`\`\``,
    "",
    "Bismillahirrahmanirrahim",
    "Laporan daftar perizinan santri:",
    "",
    ...entries.map((entry, index) =>
      `\`${index + 1}.\` _${entry.name}_ · ${entry.room} · \`${entry.status}\` _${absenceStatusLabel[entry.status]}_`,
    ),
    "",
    "🔒 _Pesan ini hanya memuat status kehadiran_",
    "Terima kasih atas koordinasinya.",
    "_Barakallahu fikum_",
  ].join("\n");
}

export function buildWeeklyDormRecapMessage({
  pesantrenName,
  weekStart,
  weekEnd,
  roomCount,
  adabComplete,
  violationsReviewed,
  achievementsReviewed,
  achievementCount,
  violationOccurrences,
  violationPoints,
  missingAdabRooms,
  missingViolationRooms,
  missingAchievementRooms,
}: {
  pesantrenName: string;
  weekStart: string;
  weekEnd: string;
  roomCount: number;
  adabComplete: number;
  violationsReviewed: number;
  achievementsReviewed: number;
  achievementCount: number;
  violationOccurrences: number;
  violationPoints: number;
  missingAdabRooms: string[];
  missingViolationRooms: string[];
  missingAchievementRooms: string[];
}) {
  const missingLines = [
    missingAdabRooms.length ? `- Huquq Sittah: ${missingAdabRooms.join(", ")}` : "",
    missingViolationRooms.length ? `- Pemeriksaan pelanggaran: ${missingViolationRooms.join(", ")}` : "",
    missingAchievementRooms.length ? `- Pemeriksaan prestasi: ${missingAchievementRooms.join(", ")}` : "",
  ].filter(Boolean);

  return [
    "📊 _RINGKASAN PEKANAN ASRAMA_",
    `🏫 _${pesantrenName}_`,
    "━━━━━━━━━━━━━━━━━━",
    `🗓️ _Pekan:_ \`\`\`${weekStart} – ${weekEnd}\`\`\``,
    `🛏️ _Kamar terpantau:_ ${roomCount}`,
    "",
    "✅ _Kelengkapan pemeriksaan_",
    `- Huquq Sittah lengkap: _${adabComplete}/${roomCount}_ kamar`,
    `- Pelanggaran diperiksa: _${violationsReviewed}/${roomCount}_ kamar`,
    `- Prestasi diperiksa: _${achievementsReviewed}/${roomCount}_ kamar`,
    "",
    `🌟 _Apresiasi tercatat:_ ${achievementCount}`,
    `⚠️ _Pelanggaran:_ ${violationOccurrences} kejadian · _${violationPoints} poin_`,
    ...(missingLines.length ? ["", "📌 _Perlu ditindaklanjuti_", ...missingLines] : ["", "✅ _Seluruh pemeriksaan pekanan sudah lengkap._"]),
    "",
    "_Ringkasan ini tidak memuat nama santri._",
    "Mohon arahan untuk tindak lanjut pekan ini.",
    "_Barakallahu fikum_",
  ].join("\n");
}

export function buildAcademicEventMessage({
  pesantrenName,
  title,
  category,
  dateRange,
  location,
  details,
}: {
  pesantrenName: string;
  title: string;
  category: string;
  dateRange: string;
  location: string | null;
  details: string | null;
}) {
  return [
    "📚 _AGENDA AKADEMIK PESANTREN_",
    `🕌 _${pesantrenName}_`,
    "━━━━━━━━━━━━━━━━━━",
    `🎓 _${title}_`,
    `✏️ _${category}_`,
    `⏰ _Waktu:_ \`\`\`${dateRange}\`\`\``,
    location ? `📍 _Lokasi:_ ${location}` : "",
    "",
    "Mohon dicatat dan disiapkan bersama.",
    "_Jazakumullahu khairan._",
  ].filter(Boolean).join("\n");
}

export function buildAcademicPeriodMessage({
  pesantrenName,
  academicYear,
  semester,
  dateRange,
}: {
  pesantrenName: string;
  academicYear: string;
  semester: string;
  dateRange: string;
}) {
  return [
    "📢 _INFORMASI PERIODE AKADEMIK_",
    `🕌 _${pesantrenName}_`,
    "━━━━━━━━━━━━━━━━━━",
    `📚 _Tahun Ajaran:_ \`\`\`${academicYear}\`\`\``,
    `🗓️ _Semester:_ ${semester}`,
    `⏰ _Periode:_ \`\`\`${dateRange}\`\`\``,
    "",
    "Periode akademik baru telah diaktifkan. Mohon menyesuaikan pengisian dan agenda sesuai periode ini.",
    "_Jazakumullahu khairan._",
  ].join("\n");
}

export function buildPortfolioMessage({
  pesantrenName,
  studentName,
  nis,
  month,
  filename,
}: {
  pesantrenName: string;
  studentName: string;
  nis: string;
  month: string;
  filename: string;
}) {
  return [
    "🌟 *PORTFOLIO PERKEMBANGAN SANTRI*",
    `🏫 _${pesantrenName}_`,
    "━━━━━━━━━━━━━━━━━━",
    `👤 *${studentName}* · NIS \`\`\`${nis}\`\`\``,
    `📆 _Periode:_ *${month}*`,
    "",
    "Alhamdulillah, berikut kami sampaikan portfolio perkembangan ananda.",
    `📎 _Laporan lengkap terlampir: ${filename}_`,
    "",
    "Semoga menjadi bahan komunikasi dan pendampingan bersama.",
    "_Jazakumullahu khairan._",
  ].join("\n");
}
