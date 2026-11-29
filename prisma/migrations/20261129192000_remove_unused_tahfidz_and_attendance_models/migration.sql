DROP TABLE "DormAttendance";
DROP TABLE "PrayerAttendance";

DROP INDEX "TahfidzEntry_type_assessment_idx";

ALTER TABLE "TahfidzEntry"
  DROP CONSTRAINT "TahfidzEntry_ayat_positive",
  DROP CONSTRAINT "TahfidzEntry_to_ayat_positive",
  DROP COLUMN "fromSurah",
  DROP COLUMN "fromAyat",
  DROP COLUMN "toSurah",
  DROP COLUMN "toAyat",
  DROP COLUMN "assessment";

DROP TYPE "DormSession";
DROP TYPE "PrayerName";
DROP TYPE "PrayerStatus";
DROP TYPE "TahfidzAssessment";
