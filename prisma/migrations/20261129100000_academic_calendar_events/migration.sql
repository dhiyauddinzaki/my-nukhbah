CREATE TYPE "AcademicEventCategory" AS ENUM (
    'ACADEMIC',
    'EXAM',
    'HOLIDAY',
    'ACTIVITY',
    'DEADLINE'
);

CREATE TABLE "AcademicCalendarEvent" (
    "id" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "details" VARCHAR(1200),
    "category" "AcademicEventCategory" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "location" VARCHAR(160),
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdById" UUID NOT NULL,
    "updatedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AcademicCalendarEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AcademicCalendarEvent_academicYearId_startDate_endDate_idx"
ON "AcademicCalendarEvent"("academicYearId", "startDate", "endDate");

CREATE INDEX "AcademicCalendarEvent_isPublished_startDate_idx"
ON "AcademicCalendarEvent"("isPublished", "startDate");

ALTER TABLE "AcademicCalendarEvent"
ADD CONSTRAINT "AcademicCalendarEvent_academicYearId_fkey"
FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "AcademicCalendarEvent_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "AcademicCalendarEvent_updatedById_fkey"
FOREIGN KEY ("updatedById") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AcademicCalendarEvent" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AcademicCalendarEvent" FROM anon, authenticated;
