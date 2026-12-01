import "server-only";
import { Prisma, PrismaClient } from "@prisma/client";

const globalDb = globalThis as typeof globalThis & { prisma?: PrismaClient };

function getPrismaOptions(): Prisma.PrismaClientOptions {
  const databaseUrl = process.env.DATABASE_URL;
  if (process.env.VERCEL !== "1" || !databaseUrl) return {};

  const url = new URL(databaseUrl);
  if (url.searchParams.get("connection_limit") !== "1") {
    url.searchParams.set("connection_limit", "1");
  }
  return { datasourceUrl: url.toString() };
}

export const db = globalDb.prisma ?? new PrismaClient(getPrismaOptions());
globalDb.prisma = db;
