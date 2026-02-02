/**
 * Zod validation schemas for domain types.
 * These schemas provide runtime validation with min/max bounds and conditional logic.
 */

import { z } from 'zod';

// Transaction type schema
export const transactionTypeSchema = z.enum(['purchase', 'refinance', 'cashOutRefi']);

// Standard loan program schema
export const standardLoanProgramSchema = z.enum(['conventional', 'fha', 'va', 'usda']);

// Special loan program schema
export const specialLoanProgramSchema = z.object({
  kind: z.literal('special'),
  code: z.string().min(1, 'Special program code is required'),
});

// Combined loan program schema
export const loanProgramSchema = z.union([standardLoanProgramSchema, specialLoanProgramSchema]);

// Term years schema - restricted to allowed values
export const termYearsSchema = z.union([
  z.literal(10),
  z.literal(15),
  z.literal(20),
  z.literal(25),
  z.literal(30),
]);

// Rate schema - decimal between 0 and 0.25 (25%)
export const rateSchema = z.number().min(0, 'Rate cannot be negative').max(0.25, 'Rate cannot exceed 25%');

// APR schema - decimal between 0 and 0.30 (30%)
export const aprSchema = z.number().min(0, 'APR cannot be negative').max(0.30, 'APR cannot exceed 30%');

// Buydown type schema
export const buydownTypeSchema = z.enum(['none', '1-0', '1-1', '2-1', '3-2-1']);

// Fee category schema
export const feeCategorySchema = z.enum(['closingCosts', 'prepaids', 'attorney', 'other']);

// Fee line schema
export const feeLineSchema = z.object({
  id: z.string().min(1, 'Fee ID is required'),
  label: z.string().min(1, 'Fee label is required'),
  amount: z.number().min(0, 'Fee amount cannot be negative'),
  category: feeCategorySchema,
  editable: z.boolean().optional(),
});

// Seller concessions schema
export const sellerConcessionsSchema = z.object({
  requested: z.number().min(0, 'Seller concessions cannot be negative'),
});

// Quote name schema
export const quoteNameSchema = z.enum(['Quote A', 'Quote B']);

// Amount schema for monetary values (must be non-negative)
const amountSchema = z.number().min(0, 'Amount cannot be negative');

// Base quote schema (without conditional validation)
const baseQuoteSchema = z.object({
  id: z.string().min(1, 'Quote ID is required'),
  name: quoteNameSchema,
  transactionType: transactionTypeSchema,
  program: loanProgramSchema,
  termYears: termYearsSchema,
  fixed: z.boolean(),
  rate: rateSchema,
  apr: aprSchema,
  salesPrice: amountSchema.optional(),
  downPayment: amountSchema.optional(),
  loanAmount: amountSchema,
  overrideLoanAmount: z.boolean().optional(),
  pointsPct: z.number().min(0).max(10).optional(), // Points typically 0-10%
  buydown: buydownTypeSchema,
  hoaMonthly: amountSchema.optional(),
  debtPayoff: amountSchema.optional(),
  fees: z.array(feeLineSchema),
  sellerConcessions: sellerConcessionsSchema.optional(),
});

// Quote schema with conditional validation
export const quoteSchema = baseQuoteSchema.superRefine((data, ctx) => {
  // Purchase transactions require salesPrice
  if (data.transactionType === 'purchase') {
    if (data.salesPrice === undefined || data.salesPrice === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Sales price is required for purchase transactions',
        path: ['salesPrice'],
      });
    }
  }

  // downPayment is only allowed for purchase transactions
  if (data.transactionType !== 'purchase' && data.downPayment !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Down payment is only allowed for purchase transactions',
      path: ['downPayment'],
    });
  }

  // debtPayoff is only allowed for refinance transactions
  if (data.transactionType === 'purchase' && data.debtPayoff !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Debt payoff is only allowed for refinance transactions',
      path: ['debtPayoff'],
    });
  }

  // If not overriding loan amount, validate derived calculation for purchase
  if (data.transactionType === 'purchase' && !data.overrideLoanAmount) {
    const expectedLoanAmount = (data.salesPrice ?? 0) - (data.downPayment ?? 0);
    // Allow small floating point differences
    if (Math.abs(data.loanAmount - expectedLoanAmount) > 0.01) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Loan amount should equal sales price minus down payment when not overridden',
        path: ['loanAmount'],
      });
    }
  }
});

// Comparison scenario schema
export const comparisonScenarioSchema = z.object({
  id: z.string().min(1, 'Scenario ID is required'),
  title: z.string().optional(),
  quoteA: quoteSchema,
  quoteB: quoteSchema,
  createdByLOId: z.string().min(1, 'LO ID is required'),
  customerEmail: z.string().email('Invalid email format').optional(),
});

// LO Profile schema
export const loProfileSchema = z.object({
  id: z.string().min(1, 'Profile ID is required'),
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  website: z.string().url('Invalid URL format').optional(),
  nmls: z.string().min(1, 'NMLS number is required'),
  officeAddress: z.string().min(1, 'Office address is required'),
  photoUrl: z.string().url('Invalid photo URL format').optional(),
});

// Type exports inferred from schemas
export type TransactionTypeSchema = z.infer<typeof transactionTypeSchema>;
export type StandardLoanProgramSchema = z.infer<typeof standardLoanProgramSchema>;
export type SpecialLoanProgramSchema = z.infer<typeof specialLoanProgramSchema>;
export type LoanProgramSchema = z.infer<typeof loanProgramSchema>;
export type TermYearsSchema = z.infer<typeof termYearsSchema>;
export type BuydownTypeSchema = z.infer<typeof buydownTypeSchema>;
export type FeeCategorySchema = z.infer<typeof feeCategorySchema>;
export type FeeLineSchema = z.infer<typeof feeLineSchema>;
export type SellerConcessionsSchema = z.infer<typeof sellerConcessionsSchema>;
export type QuoteNameSchema = z.infer<typeof quoteNameSchema>;
export type QuoteSchema = z.infer<typeof quoteSchema>;
export type ComparisonScenarioSchema = z.infer<typeof comparisonScenarioSchema>;
export type LOProfileSchema = z.infer<typeof loProfileSchema>;
