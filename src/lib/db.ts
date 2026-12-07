import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  // Kept small and explicit: every web process opens its own pool, and the
  // total across processes must stay under Postgres's max_connections.
  const max = Number(process.env.DB_POOL_MAX) || 8;
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, max }),
  });
}

/** Created on first use, so builds that never touch the database need no DATABASE_URL. */
export function db() {
  return (globalForPrisma.prisma ??= createClient());
}
