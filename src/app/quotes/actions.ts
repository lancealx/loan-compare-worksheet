'use server';

/**
 * Server actions for scenario, quote, and fee persistence.
 * These actions handle CRUD operations with the database via Prisma.
 */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/server/db';
import type { Quote, FeeLine, ComparisonScenario, LoanProgram } from '@/domain/types';

// ============================================================================
// Zod Schemas for Action Payloads
// ============================================================================

const feeLineInputSchema = z.object({
  id: z.string().optional(), // Optional for new fees
  label: z.string().min(1),
  amount: z.number().min(0),
  category: z.enum(['closingCosts', 'prepaids', 'attorney', 'other']),
  editable: z.boolean().optional(),
  sortOrder: z.number().optional(),
});

const quoteInputSchema = z.object({
  id: z.string().optional(), // Optional for new quotes
  name: z.enum(['Quote A', 'Quote B']),
  transactionType: z.enum(['purchase', 'refinance', 'cashOutRefi']),
  program: z.union([
    z.enum(['conventional', 'fha', 'va', 'usda']),
    z.object({ kind: z.literal('special'), code: z.string() }),
  ]),
  termYears: z.number().int().min(10).max(30),
  fixed: z.boolean(),
  rate: z.number().min(0).max(0.25), // Decimal rate
  apr: z.number().min(0).max(0.30),
  salesPrice: z.number().min(0).optional(),
  downPayment: z.number().min(0).optional(),
  loanAmount: z.number().min(0),
  overrideLoanAmount: z.boolean().optional(),
  pointsPct: z.number().min(0).max(0.10).optional(),
  buydown: z.enum(['none', '1-0', '1-1', '2-1', '3-2-1']),
  hoaMonthly: z.number().min(0).optional(),
  debtPayoff: z.number().min(0).optional(),
  sellerConcessions: z.number().min(0).optional(),
  fees: z.array(feeLineInputSchema).optional(),
});

const createScenarioInputSchema = z.object({
  title: z.string().optional(),
  createdByLOId: z.string().min(1),
  customerEmail: z.string().email().optional(),
  quoteA: quoteInputSchema,
  quoteB: quoteInputSchema,
});

const updateQuoteInputSchema = quoteInputSchema.partial().extend({
  id: z.string().min(1),
});

export type FeeLineInput = z.infer<typeof feeLineInputSchema>;
export type QuoteInput = z.infer<typeof quoteInputSchema>;
export type CreateScenarioInput = z.infer<typeof createScenarioInputSchema>;
export type UpdateQuoteInput = z.infer<typeof updateQuoteInputSchema>;

// ============================================================================
// Result Types
// ============================================================================

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Convert dollars to cents for database storage.
 */
function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Convert cents to dollars for domain objects.
 */
function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * Serialize LoanProgram for database storage.
 */
function serializeProgram(program: LoanProgram): string {
  if (typeof program === 'string') {
    return program;
  }
  return JSON.stringify(program);
}

/**
 * Deserialize LoanProgram from database storage.
 */
function deserializeProgram(programStr: string): LoanProgram {
  // Check if it's a standard program string
  if (['conventional', 'fha', 'va', 'usda'].includes(programStr)) {
    return programStr as 'conventional' | 'fha' | 'va' | 'usda';
  }
  // Otherwise it's a JSON special program
  try {
    return JSON.parse(programStr) as { kind: 'special'; code: string };
  } catch {
    return 'conventional'; // Default fallback
  }
}

/**
 * Create a quote in the database.
 */
async function createQuoteInDb(input: QuoteInput): Promise<string> {
  const quote = await prisma.quote.create({
    data: {
      name: input.name,
      transactionType: input.transactionType,
      program: serializeProgram(input.program),
      termYears: input.termYears,
      fixed: input.fixed,
      rate: input.rate,
      apr: input.apr,
      salesPrice: input.salesPrice,
      downPayment: input.downPayment,
      loanAmount: input.loanAmount,
      overrideLoanAmount: input.overrideLoanAmount,
      pointsPct: input.pointsPct,
      buydown: input.buydown,
      hoaMonthly: input.hoaMonthly,
      debtPayoff: input.debtPayoff,
      sellerConcessions: input.sellerConcessions,
      fees: {
        create:
          input.fees?.map((fee, index) => ({
            label: fee.label,
            amount: toCents(fee.amount),
            category: fee.category,
            editable: fee.editable ?? true,
            sortOrder: fee.sortOrder ?? index,
          })) ?? [],
      },
    },
  });
  return quote.id;
}

/**
 * Convert database Quote to domain Quote.
 */
function dbQuoteToDomain(
  dbQuote: Awaited<ReturnType<typeof prisma.quote.findUnique>> & {
    fees: Array<{
      id: string;
      label: string;
      amount: number;
      category: string;
      editable: boolean;
      sortOrder: number;
    }>;
  }
): Quote {
  return {
    id: dbQuote!.id,
    name: dbQuote!.name as Quote['name'],
    transactionType: dbQuote!.transactionType as Quote['transactionType'],
    program: deserializeProgram(dbQuote!.program),
    termYears: dbQuote!.termYears as Quote['termYears'],
    fixed: dbQuote!.fixed,
    rate: dbQuote!.rate,
    apr: dbQuote!.apr,
    salesPrice: dbQuote!.salesPrice ?? undefined,
    downPayment: dbQuote!.downPayment ?? undefined,
    loanAmount: dbQuote!.loanAmount,
    overrideLoanAmount: dbQuote!.overrideLoanAmount ?? undefined,
    pointsPct: dbQuote!.pointsPct ?? undefined,
    buydown: dbQuote!.buydown as Quote['buydown'],
    hoaMonthly: dbQuote!.hoaMonthly ?? undefined,
    debtPayoff: dbQuote!.debtPayoff ?? undefined,
    sellerConcessions: dbQuote!.sellerConcessions
      ? { requested: dbQuote!.sellerConcessions }
      : undefined,
    fees: dbQuote!.fees
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((fee) => ({
        id: fee.id,
        label: fee.label,
        amount: fromCents(fee.amount),
        category: fee.category as FeeLine['category'],
        editable: fee.editable,
      })),
  };
}

// ============================================================================
// Server Actions
// ============================================================================

/**
 * Create a new comparison scenario with two quotes.
 */
export async function createScenario(
  input: CreateScenarioInput
): Promise<ActionResult<string>> {
  try {
    const validated = createScenarioInputSchema.parse(input);

    // Create both quotes first
    const quoteAId = await createQuoteInDb(validated.quoteA);
    const quoteBId = await createQuoteInDb(validated.quoteB);

    // Create the scenario
    const scenario = await prisma.scenario.create({
      data: {
        title: validated.title,
        createdById: validated.createdByLOId,
        customerEmail: validated.customerEmail,
        quoteAId,
        quoteBId,
      },
    });

    revalidatePath('/quotes');
    return { success: true, data: scenario.id };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}`,
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get a scenario by ID with nested quotes and fees.
 */
export async function getScenario(
  scenarioId: string
): Promise<ActionResult<ComparisonScenario>> {
  try {
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      include: {
        quoteA: { include: { fees: true } },
        quoteB: { include: { fees: true } },
      },
    });

    if (!scenario) {
      return { success: false, error: 'Scenario not found' };
    }

    const domainScenario: ComparisonScenario = {
      id: scenario.id,
      title: scenario.title ?? undefined,
      quoteA: dbQuoteToDomain(scenario.quoteA),
      quoteB: dbQuoteToDomain(scenario.quoteB),
      createdByLOId: scenario.createdById,
      customerEmail: scenario.customerEmail ?? undefined,
    };

    return { success: true, data: domainScenario };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Update a quote by ID.
 */
export async function updateQuote(
  input: UpdateQuoteInput
): Promise<ActionResult<Quote>> {
  try {
    const validated = updateQuoteInputSchema.parse(input);
    const { id, fees, ...quoteData } = validated;

    // Build update data, only including defined fields
    const updateData: Record<string, unknown> = {};

    if (quoteData.name !== undefined) updateData.name = quoteData.name;
    if (quoteData.transactionType !== undefined)
      updateData.transactionType = quoteData.transactionType;
    if (quoteData.program !== undefined)
      updateData.program = serializeProgram(quoteData.program);
    if (quoteData.termYears !== undefined)
      updateData.termYears = quoteData.termYears;
    if (quoteData.fixed !== undefined) updateData.fixed = quoteData.fixed;
    if (quoteData.rate !== undefined) updateData.rate = quoteData.rate;
    if (quoteData.apr !== undefined) updateData.apr = quoteData.apr;
    if (quoteData.salesPrice !== undefined)
      updateData.salesPrice = quoteData.salesPrice;
    if (quoteData.downPayment !== undefined)
      updateData.downPayment = quoteData.downPayment;
    if (quoteData.loanAmount !== undefined)
      updateData.loanAmount = quoteData.loanAmount;
    if (quoteData.overrideLoanAmount !== undefined)
      updateData.overrideLoanAmount = quoteData.overrideLoanAmount;
    if (quoteData.pointsPct !== undefined)
      updateData.pointsPct = quoteData.pointsPct;
    if (quoteData.buydown !== undefined) updateData.buydown = quoteData.buydown;
    if (quoteData.hoaMonthly !== undefined)
      updateData.hoaMonthly = quoteData.hoaMonthly;
    if (quoteData.debtPayoff !== undefined)
      updateData.debtPayoff = quoteData.debtPayoff;
    if (quoteData.sellerConcessions !== undefined)
      updateData.sellerConcessions = quoteData.sellerConcessions;

    const updatedQuote = await prisma.quote.update({
      where: { id },
      data: updateData,
      include: { fees: true },
    });

    revalidatePath('/quotes');
    return { success: true, data: dbQuoteToDomain(updatedQuote) };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}`,
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Upsert fee lines for a quote.
 * This replaces all existing fees with the provided fees.
 */
export async function upsertFees(
  quoteId: string,
  fees: FeeLineInput[]
): Promise<ActionResult<FeeLine[]>> {
  try {
    // Validate fees
    const validated = z.array(feeLineInputSchema).parse(fees);

    // Delete all existing fees for this quote
    await prisma.feeLine.deleteMany({
      where: { quoteId },
    });

    // Create new fees
    const createdFees = await prisma.$transaction(
      validated.map((fee, index) =>
        prisma.feeLine.create({
          data: {
            quoteId,
            label: fee.label,
            amount: toCents(fee.amount),
            category: fee.category,
            editable: fee.editable ?? true,
            sortOrder: fee.sortOrder ?? index,
          },
        })
      )
    );

    const domainFees: FeeLine[] = createdFees.map((fee) => ({
      id: fee.id,
      label: fee.label,
      amount: fromCents(fee.amount),
      category: fee.category as FeeLine['category'],
      editable: fee.editable,
    }));

    revalidatePath('/quotes');
    return { success: true, data: domainFees };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}`,
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Update scenario metadata (title, customerEmail).
 */
export async function updateScenario(
  scenarioId: string,
  data: { title?: string; customerEmail?: string }
): Promise<ActionResult<{ id: string }>> {
  try {
    const scenario = await prisma.scenario.update({
      where: { id: scenarioId },
      data: {
        title: data.title,
        customerEmail: data.customerEmail,
      },
    });

    revalidatePath('/quotes');
    return { success: true, data: { id: scenario.id } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Delete a scenario and its associated quotes and fees.
 */
export async function deleteScenario(
  scenarioId: string
): Promise<ActionResult<void>> {
  try {
    // Get the scenario to find quote IDs
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      select: { quoteAId: true, quoteBId: true },
    });

    if (!scenario) {
      return { success: false, error: 'Scenario not found' };
    }

    // Delete in order: scenario first (due to unique constraints), then quotes
    // Fees are cascade deleted with quotes
    await prisma.scenario.delete({ where: { id: scenarioId } });
    await prisma.quote.delete({ where: { id: scenario.quoteAId } });
    await prisma.quote.delete({ where: { id: scenario.quoteBId } });

    revalidatePath('/quotes');
    return { success: true, data: undefined };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * List all scenarios for a loan officer.
 */
export async function listScenarios(
  loId: string
): Promise<ActionResult<Array<{ id: string; title?: string; createdAt: Date }>>> {
  try {
    const scenarios = await prisma.scenario.findMany({
      where: { createdById: loId },
      select: {
        id: true,
        title: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: scenarios.map((s) => ({
        id: s.id,
        title: s.title ?? undefined,
        createdAt: s.createdAt,
      })),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
