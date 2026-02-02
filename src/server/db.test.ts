/**
 * Database layer tests for Prisma schema and basic CRUD operations.
 * Uses SQLite in-memory database for isolation.
 */

import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';
import { execSync } from 'node:child_process';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { PrismaClient } from '@/generated/prisma/client';

// Test database path - use temp directory
const testDbPath = path.join(os.tmpdir(), `prisma-test-${Date.now()}.db`);
const testDbUrl = `file:${testDbPath}`;

let prisma: PrismaClient;

beforeAll(async () => {
  // Apply migrations to test database
  execSync('npx prisma db push', {
    env: { ...process.env, DATABASE_URL: testDbUrl },
    cwd: process.cwd(),
    stdio: 'pipe',
  });

  // Create Prisma client with test database
  const adapter = new PrismaLibSql({ url: testDbUrl });
  prisma = new PrismaClient({ adapter });
});

afterAll(async () => {
  await prisma.$disconnect();

  // Clean up test database
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
});

describe('LOProfile model', () => {
  it('should create and retrieve an LO profile', async () => {
    const profile = await prisma.lOProfile.create({
      data: {
        email: 'test@example.com',
        name: 'Test LO',
        phone: '555-000-1234',
        nmls: '999999',
        officeAddress: '123 Test St',
      },
    });

    expect(profile.id).toBeDefined();
    expect(profile.email).toBe('test@example.com');
    expect(profile.name).toBe('Test LO');
    expect(profile.nmls).toBe('999999');

    const retrieved = await prisma.lOProfile.findUnique({
      where: { id: profile.id },
    });

    expect(retrieved).toEqual(profile);
  });

  it('should enforce unique email constraint', async () => {
    await prisma.lOProfile.create({
      data: {
        email: 'unique@example.com',
        name: 'First LO',
        phone: '555-111-1111',
        nmls: '111111',
        officeAddress: '111 First St',
      },
    });

    await expect(
      prisma.lOProfile.create({
        data: {
          email: 'unique@example.com',
          name: 'Second LO',
          phone: '555-222-2222',
          nmls: '222222',
          officeAddress: '222 Second St',
        },
      })
    ).rejects.toThrow();
  });
});

describe('Quote model', () => {
  it('should create a quote with fees', async () => {
    const quote = await prisma.quote.create({
      data: {
        name: 'Quote A',
        transactionType: 'purchase',
        program: 'conventional',
        termYears: 30,
        fixed: true,
        rate: 0.065,
        apr: 0.0675,
        salesPrice: 400000,
        downPayment: 80000,
        loanAmount: 320000,
        buydown: 'none',
        fees: {
          create: [
            { label: 'Origination', amount: 100000, category: 'closingCosts', sortOrder: 0 },
            { label: 'Appraisal', amount: 55000, category: 'closingCosts', sortOrder: 1 },
          ],
        },
      },
      include: { fees: true },
    });

    expect(quote.id).toBeDefined();
    expect(quote.loanAmount).toBe(320000);
    expect(quote.fees).toHaveLength(2);
    expect(quote.fees[0].amount).toBe(100000); // cents
  });

  it('should store fees in cents', async () => {
    const quote = await prisma.quote.create({
      data: {
        name: 'Quote B',
        transactionType: 'refinance',
        program: 'fha',
        termYears: 15,
        fixed: true,
        rate: 0.055,
        apr: 0.058,
        loanAmount: 250000,
        buydown: 'none',
        fees: {
          create: [{ label: 'Test Fee', amount: 123456, category: 'closingCosts', sortOrder: 0 }],
        },
      },
      include: { fees: true },
    });

    // 123456 cents = $1,234.56
    expect(quote.fees[0].amount).toBe(123456);
  });
});

describe('Scenario model', () => {
  it('should create a scenario linking LO and quotes', async () => {
    // Create LO
    const lo = await prisma.lOProfile.create({
      data: {
        email: 'scenario-lo@example.com',
        name: 'Scenario LO',
        phone: '555-333-3333',
        nmls: '333333',
        officeAddress: '333 Scenario St',
      },
    });

    // Create quotes
    const quoteA = await prisma.quote.create({
      data: {
        name: 'Quote A',
        transactionType: 'purchase',
        program: 'conventional',
        termYears: 30,
        fixed: true,
        rate: 0.065,
        apr: 0.068,
        loanAmount: 300000,
        buydown: 'none',
      },
    });

    const quoteB = await prisma.quote.create({
      data: {
        name: 'Quote B',
        transactionType: 'purchase',
        program: 'conventional',
        termYears: 30,
        fixed: true,
        rate: 0.0625,
        apr: 0.067,
        loanAmount: 300000,
        buydown: '2-1',
      },
    });

    // Create scenario
    const scenario = await prisma.scenario.create({
      data: {
        title: 'Test Comparison',
        createdById: lo.id,
        customerEmail: 'customer@example.com',
        quoteAId: quoteA.id,
        quoteBId: quoteB.id,
      },
      include: { createdBy: true, quoteA: true, quoteB: true },
    });

    expect(scenario.id).toBeDefined();
    expect(scenario.createdBy.email).toBe('scenario-lo@example.com');
    expect(scenario.quoteA.rate).toBe(0.065);
    expect(scenario.quoteB.rate).toBe(0.0625);
    expect(scenario.quoteB.buydown).toBe('2-1');
  });
});

describe('FeeLine cascade delete', () => {
  it('should delete fees when quote is deleted', async () => {
    const quote = await prisma.quote.create({
      data: {
        name: 'Quote A',
        transactionType: 'purchase',
        program: 'va',
        termYears: 30,
        fixed: true,
        rate: 0.06,
        apr: 0.062,
        loanAmount: 400000,
        buydown: 'none',
        fees: {
          create: [
            { label: 'Fee 1', amount: 10000, category: 'closingCosts', sortOrder: 0 },
            { label: 'Fee 2', amount: 20000, category: 'prepaids', sortOrder: 1 },
          ],
        },
      },
      include: { fees: true },
    });

    const feeIds = quote.fees.map((f) => f.id);

    // Delete the quote
    await prisma.quote.delete({ where: { id: quote.id } });

    // Fees should be deleted
    const remainingFees = await prisma.feeLine.findMany({
      where: { id: { in: feeIds } },
    });

    expect(remainingFees).toHaveLength(0);
  });
});
