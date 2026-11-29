export const academicEventCategoryValues = [
  "ACADEMIC",
  "EXAM",
  "HOLIDAY",
  "ACTIVITY",
  "DEADLINE",
] as const;

export type AcademicEventCategoryValue = (typeof academicEventCategoryValues)[number];

export const academicEventCategoryLabel: Record<AcademicEventCategoryValue, string> = {
  ACADEMIC: "Akademik",
  EXAM: "Ujian",
  HOLIDAY: "Libur",
  ACTIVITY: "Kegiatan",
  DEADLINE: "Batas pengumpulan",
};
