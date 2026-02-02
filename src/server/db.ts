/**
 * Prisma client singleton for database access.
 * Prevents multiple instances during development with hot reloading.
 *
 * Uses libSQL adapter for SQLite support in Prisma 7.
 */

import * as path from 'node:path';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { PrismaClient } from '@/generated/prisma/client';

// Declare global type for the Prisma client singleton
declare global {
  var prisma: PrismaClient | undefined;
}

// Resolve database URL - handle relative paths from project root
function getDatabaseUrl(): string {
  const dbUrl = process.env.DATABASE_URL ?? 'file:./prisma/dev.db';

  // If relative path, resolve from project root (cwd in Next.js)
  if (dbUrl.startsWith('file:./')) {
    const projectRoot = process.cwd();
    return `file:${path.join(projectRoot, dbUrl.slice(7))}`;
  }

  return dbUrl;
}

// Create Prisma client with libSQL adapter
function createPrismaClient(): PrismaClient {
  const adapter = new PrismaLibSql({ url: getDatabaseUrl() });
  return new PrismaClient({ adapter });
}

// Create a singleton instance of PrismaClient
// In development, we store it on globalThis to prevent multiple instances
// during hot module replacement (HMR)
const prisma = globalThis.prisma ?? createPrismaClient();

// In development, attach to global object to persist across HMR
if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = prisma;
}

export { prisma };

// Export the PrismaClient type for use in other modules
export type { PrismaClient };
