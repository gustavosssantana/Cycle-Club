import { PrismaClient } from "@prisma/client";

/**
 * Instancia unica do Prisma Client, reaproveitada entre hot-reloads em dev
 * (evita esgotar conexoes abrindo um client novo a cada reload do tsx watch).
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
