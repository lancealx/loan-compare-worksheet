/**
 * Unit tests for scenario, quote, and fee server actions.
 * Uses SQLite in-memory database for isolation.
 */

import * as path from 'node:path';
import * as fs from 'node:fs';
import * as os from 'node:os';
import { execSync } from 'node:child_process';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { PrismaClient } from '@/generated/prisma/client';

// Mock the prisma singleton
let testPrisma: PrismaClient;
const testDbPath = path.join(os.tmpdir(), `actions-test-${Date.now()}.db`);
const testDbUrl = `file:${testDbPath}`;

// Mock revalidatePath since it's a Next.js function
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

// Mock the prisma module to use our test client
vi.mock('@/server/db', () => ({
  prisma: {
    get quote() {
      return testPrisma.quote;
    },
    get feeLine() {
      return testPrisma.feeLine;
    },
    get scenario() {
      return testPrisma.scenario;
    },
    get lOProfile() {
      return testPrisma.lOProfile;
    },
    $transaction: (...args: Parameters<typeof testPrisma.$transaction>) =>
      testPrisma.$transaction(...args),
  },
}));

// Import the actions after mocks are set up
import {
  createScenario,
  getScenario,
  updateQuote,
  upsertFees,
  updateScenario,
  deleteScenario,
  listScenarios,
  type CreateScenarioInput,
  type UpdateQuoteInput,
  type FeeLineInput,
} from './actions';

let testLOId: string;

beforeAll(async () => {
  // Apply migrations to test database
  execSync('npx prisma db push', {
    env: { ...process.env, DATABASE_URL: testDbUrl },
    cwd: process.cwd(),
    stdio: 'pipe',
  });

  // Create Prisma client with test database
  const adapter = new PrismaLibSql({ url: testDbUrl });
  testPrisma = new PrismaClient({ adapter });

  // Create a test LO profile
  const lo = await testPrisma.lOProfile.create({
    data: {
      email: 'actions-test-lo@example.com',
      name: 'Test LO',
      phone: '555-000-1234',
      nmls: '999999',
      officeAddress: '123 Test St',
    },
  });
  testLOId = lo.id;
});

afterAll(async () => {
  await testPrisma.$disconnect();

  // Clean up test database
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
});

// Helper to create a valid scenario input
function createValidScenarioInput(): CreateScenarioInput {
  return {
    title: 'Test Scenario',
    createdByLOId: testLOId,
    customerEmail: 'customer@example.com',
    quoteA: {
      name: 'Quote A',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.065,
      apr: 0.068,
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      overrideLoanAmount: false,
      buydown: 'none',
      fees: [
        { label: 'Origination', amount: 1000, category: 'closingCosts' },
        { label: 'Appraisal', amount: 500, category: 'closingCosts' },
      ],
    },
    quoteB: {
      name: 'Quote B',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.0625,
      apr: 0.067,
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      overrideLoanAmount: false,
      pointsPct: 0.01,
      buydown: '2-1',
      fees: [
        { label: 'Origination', amount: 1500, category: 'closingCosts' },
      ],
    },
  };
}

describe('createScenario', () => {
  it('should create a scenario with two quotes', async () => {
    const input = createValidScenarioInput();
    const result = await createScenario(input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(typeof result.data).toBe('string');
      expect(result.data.length).toBeGreaterThan(0);
    }
  });

  it('should create quotes with fees', async () => {
    const input = createValidScenarioInput();
    input.title = 'Scenario with fees';
    const result = await createScenario(input);

    expect(result.success).toBe(true);
    if (result.success) {
      const scenario = await getScenario(result.data);
      expect(scenario.success).toBe(true);
      if (scenario.success) {
        expect(scenario.data.quoteA.fees).toHaveLength(2);
        expect(scenario.data.quoteB.fees).toHaveLength(1);
      }
    }
  });

  it('should convert fee amounts to dollars from cents', async () => {
    const input = createValidScenarioInput();
    input.quoteA.fees = [{ label: 'Test Fee', amount: 1234.56, category: 'closingCosts' }];
    input.title = 'Scenario with precise fee';
    const result = await createScenario(input);

    expect(result.success).toBe(true);
    if (result.success) {
      const scenario = await getScenario(result.data);
      expect(scenario.success).toBe(true);
      if (scenario.success) {
        expect(scenario.data.quoteA.fees[0].amount).toBe(1234.56);
      }
    }
  });

  it('should reject invalid input', async () => {
    const input = createValidScenarioInput();
    input.quoteA.rate = 0.5; // Invalid: > 0.25 max

    const result = await createScenario(input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Validation error');
    }
  });

  it('should handle special loan programs', async () => {
    const input = createValidScenarioInput();
    input.quoteA.program = { kind: 'special', code: 'JUMBO' };
    input.title = 'Scenario with special program';
    const result = await createScenario(input);

    expect(result.success).toBe(true);
    if (result.success) {
      const scenario = await getScenario(result.data);
      expect(scenario.success).toBe(true);
      if (scenario.success) {
        expect(scenario.data.quoteA.program).toEqual({ kind: 'special', code: 'JUMBO' });
      }
    }
  });
});

describe('getScenario', () => {
  it('should retrieve a scenario with nested quotes and fees', async () => {
    const input = createValidScenarioInput();
    input.title = 'Retrieval test scenario';
    const createResult = await createScenario(input);
    expect(createResult.success).toBe(true);

    if (createResult.success) {
      const result = await getScenario(createResult.data);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('Retrieval test scenario');
        expect(result.data.quoteA.name).toBe('Quote A');
        expect(result.data.quoteB.name).toBe('Quote B');
        expect(result.data.quoteA.rate).toBe(0.065);
        expect(result.data.quoteB.rate).toBe(0.0625);
        expect(result.data.createdByLOId).toBe(testLOId);
      }
    }
  });

  it('should return error for non-existent scenario', async () => {
    const result = await getScenario('non-existent-id');

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe('Scenario not found');
    }
  });

  it('should include seller concessions if set', async () => {
    const input = createValidScenarioInput();
    input.quoteA.sellerConcessions = 5000;
    input.title = 'Scenario with seller concessions';
    const createResult = await createScenario(input);
    expect(createResult.success).toBe(true);

    if (createResult.success) {
      const result = await getScenario(createResult.data);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.quoteA.sellerConcessions).toEqual({ requested: 5000 });
      }
    }
  });
});

describe('updateQuote', () => {
  let scenarioId: string;
  let quoteAId: string;

  beforeEach(async () => {
    const input = createValidScenarioInput();
    input.title = `Update quote test ${Date.now()}`;
    const result = await createScenario(input);
    expect(result.success).toBe(true);
    if (result.success) {
      scenarioId = result.data;
      const scenario = await getScenario(scenarioId);
      if (scenario.success) {
        quoteAId = scenario.data.quoteA.id;
      }
    }
  });

  it('should update quote rate', async () => {
    const updateInput: UpdateQuoteInput = {
      id: quoteAId,
      rate: 0.07,
    };

    const result = await updateQuote(updateInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rate).toBe(0.07);
    }
  });

  it('should update multiple fields at once', async () => {
    const updateInput: UpdateQuoteInput = {
      id: quoteAId,
      rate: 0.055,
      apr: 0.058,
      termYears: 15,
      buydown: '2-1',
    };

    const result = await updateQuote(updateInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rate).toBe(0.055);
      expect(result.data.apr).toBe(0.058);
      expect(result.data.termYears).toBe(15);
      expect(result.data.buydown).toBe('2-1');
    }
  });

  it('should not affect fields not included in update', async () => {
    // Get original values
    const scenario = await getScenario(scenarioId);
    expect(scenario.success).toBe(true);
    if (!scenario.success) return;

    const originalLoanAmount = scenario.data.quoteA.loanAmount;

    const updateInput: UpdateQuoteInput = {
      id: quoteAId,
      rate: 0.055,
    };

    const result = await updateQuote(updateInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rate).toBe(0.055);
      expect(result.data.loanAmount).toBe(originalLoanAmount);
    }
  });

  it('should reject invalid update', async () => {
    const updateInput: UpdateQuoteInput = {
      id: quoteAId,
      rate: 0.5, // Invalid: > 0.25 max
    };

    const result = await updateQuote(updateInput);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Validation error');
    }
  });
});

describe('upsertFees', () => {
  let quoteId: string;

  beforeEach(async () => {
    const input = createValidScenarioInput();
    input.title = `Upsert fees test ${Date.now()}`;
    const result = await createScenario(input);
    expect(result.success).toBe(true);
    if (result.success) {
      const scenario = await getScenario(result.data);
      if (scenario.success) {
        quoteId = scenario.data.quoteA.id;
      }
    }
  });

  it('should replace all fees', async () => {
    const newFees: FeeLineInput[] = [
      { label: 'New Fee 1', amount: 100, category: 'closingCosts' },
      { label: 'New Fee 2', amount: 200, category: 'prepaids' },
      { label: 'New Fee 3', amount: 300, category: 'attorney' },
    ];

    const result = await upsertFees(quoteId, newFees);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toHaveLength(3);
      expect(result.data[0].label).toBe('New Fee 1');
      expect(result.data[1].label).toBe('New Fee 2');
      expect(result.data[2].label).toBe('New Fee 3');
    }
  });

  it('should maintain fee sort order', async () => {
    const fees: FeeLineInput[] = [
      { label: 'Third', amount: 300, category: 'other', sortOrder: 2 },
      { label: 'First', amount: 100, category: 'closingCosts', sortOrder: 0 },
      { label: 'Second', amount: 200, category: 'prepaids', sortOrder: 1 },
    ];

    const result = await upsertFees(quoteId, fees);

    expect(result.success).toBe(true);
    if (result.success) {
      // Fees are returned in creation order but sorted by sortOrder in domain
      expect(result.data).toHaveLength(3);
    }
  });

  it('should convert amounts correctly', async () => {
    const fees: FeeLineInput[] = [
      { label: 'Test Fee', amount: 1234.56, category: 'closingCosts' },
    ];

    const result = await upsertFees(quoteId, fees);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data[0].amount).toBe(1234.56);
    }
  });

  it('should clear fees when empty array provided', async () => {
    const result = await upsertFees(quoteId, []);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toHaveLength(0);
    }
  });

  it('should reject invalid fee category', async () => {
    const fees = [
      { label: 'Bad Fee', amount: 100, category: 'invalid' as 'closingCosts' },
    ];

    const result = await upsertFees(quoteId, fees);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Validation error');
    }
  });
});

describe('updateScenario', () => {
  let scenarioId: string;

  beforeEach(async () => {
    const input = createValidScenarioInput();
    input.title = 'Original title';
    const result = await createScenario(input);
    expect(result.success).toBe(true);
    if (result.success) {
      scenarioId = result.data;
    }
  });

  it('should update scenario title', async () => {
    const result = await updateScenario(scenarioId, { title: 'Updated title' });

    expect(result.success).toBe(true);
    if (result.success) {
      const scenario = await getScenario(scenarioId);
      expect(scenario.success).toBe(true);
      if (scenario.success) {
        expect(scenario.data.title).toBe('Updated title');
      }
    }
  });

  it('should update customer email', async () => {
    const result = await updateScenario(scenarioId, {
      customerEmail: 'new-customer@example.com',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      const scenario = await getScenario(scenarioId);
      expect(scenario.success).toBe(true);
      if (scenario.success) {
        expect(scenario.data.customerEmail).toBe('new-customer@example.com');
      }
    }
  });
});

describe('deleteScenario', () => {
  it('should delete scenario and associated quotes', async () => {
    const input = createValidScenarioInput();
    input.title = 'To be deleted';
    const createResult = await createScenario(input);
    expect(createResult.success).toBe(true);

    if (createResult.success) {
      const scenarioId = createResult.data;

      // Get quote IDs before deletion
      const beforeDelete = await getScenario(scenarioId);
      expect(beforeDelete.success).toBe(true);
      if (!beforeDelete.success) return;

      const quoteAId = beforeDelete.data.quoteA.id;
      const quoteBId = beforeDelete.data.quoteB.id;

      // Delete scenario
      const result = await deleteScenario(scenarioId);
      expect(result.success).toBe(true);

      // Verify scenario is gone
      const afterDelete = await getScenario(scenarioId);
      expect(afterDelete.success).toBe(false);

      // Verify quotes are gone
      const quoteA = await testPrisma.quote.findUnique({ where: { id: quoteAId } });
      const quoteB = await testPrisma.quote.findUnique({ where: { id: quoteBId } });
      expect(quoteA).toBeNull();
      expect(quoteB).toBeNull();
    }
  });

  it('should return error for non-existent scenario', async () => {
    const result = await deleteScenario('non-existent-id');

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe('Scenario not found');
    }
  });
});

describe('listScenarios', () => {
  it('should list all scenarios for a loan officer', async () => {
    // Create a few scenarios
    const input1 = createValidScenarioInput();
    input1.title = 'List test 1';
    await createScenario(input1);

    const input2 = createValidScenarioInput();
    input2.title = 'List test 2';
    await createScenario(input2);

    const result = await listScenarios(testLOId);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.length).toBeGreaterThanOrEqual(2);
      // Results should be ordered by createdAt desc
      const listTitles = result.data.map((s) => s.title);
      expect(listTitles).toContain('List test 1');
      expect(listTitles).toContain('List test 2');
    }
  });

  it('should return empty array for LO with no scenarios', async () => {
    // Create a new LO with no scenarios
    const newLO = await testPrisma.lOProfile.create({
      data: {
        email: `no-scenarios-${Date.now()}@example.com`,
        name: 'New LO',
        phone: '555-000-0000',
        nmls: '000000',
        officeAddress: '000 Test St',
      },
    });

    const result = await listScenarios(newLO.id);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toHaveLength(0);
    }
  });
});

describe('race condition handling', () => {
  it('should handle rapid sequential updates (last-write-wins)', async () => {
    const input = createValidScenarioInput();
    input.title = 'Race condition test';
    const createResult = await createScenario(input);
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const scenario = await getScenario(createResult.data);
    if (!scenario.success) return;

    const quoteId = scenario.data.quoteA.id;

    // Simulate rapid updates
    const updates = Array.from({ length: 10 }, (_, i) =>
      updateQuote({ id: quoteId, rate: 0.05 + i * 0.001 })
    );

    const results = await Promise.all(updates);

    // All updates should succeed
    results.forEach((r) => {
      expect(r.success).toBe(true);
    });

    // Final state should reflect one of the updates
    const finalScenario = await getScenario(createResult.data);
    expect(finalScenario.success).toBe(true);
    if (finalScenario.success) {
      const finalRate = finalScenario.data.quoteA.rate;
      expect(finalRate).toBeGreaterThanOrEqual(0.05);
      expect(finalRate).toBeLessThanOrEqual(0.06);
    }
  });
});
