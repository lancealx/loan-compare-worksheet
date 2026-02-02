/**
 * Form schema for Quote editing with react-hook-form.
 *
 * This schema is designed for form state management and differs slightly
 * from the domain schema by using display-friendly types (percentages
 * as user-entered values that get converted to decimals).
 */

import { z } from 'zod';

// Transaction type options
export const transactionTypes = ['purchase', 'refinance', 'cashOutRefi'] as const;
export type TransactionTypeOption = (typeof transactionTypes)[number];

// Standard loan programs
export const loanPrograms = ['conventional', 'fha', 'va', 'usda'] as const;
export type LoanProgramOption = (typeof loanPrograms)[number];

// Term options
export const termOptions = [10, 15, 20, 25, 30] as const;
export type TermOption = (typeof termOptions)[number];

// Buydown options
export const buydownOptions = ['none', '1-0', '1-1', '2-1', '3-2-1'] as const;
export type BuydownOption = (typeof buydownOptions)[number];

/**
 * Form schema for a quote.
 *
 * Note: Rates are entered as percentages (e.g., 6.5) and converted to decimals
 * when saving to the domain model.
 */
export const quoteFormSchema = z.object({
  id: z.string().min(1),
  name: z.enum(['Quote A', 'Quote B']),
  transactionType: z.enum(transactionTypes),
  program: z.enum(loanPrograms),
  // termYears is validated as a plain number; UI constrains to valid options
  termYears: z.number().int().min(10).max(30),
  fixed: z.boolean(),
  // Rate as percentage (e.g., 6.5 for 6.5%)
  rate: z.number().min(0, 'Rate cannot be negative').max(25, 'Rate cannot exceed 25%'),
  // APR as percentage
  apr: z.number().min(0, 'APR cannot be negative').max(30, 'APR cannot exceed 30%'),
  salesPrice: z.number().min(0).optional(),
  downPayment: z.number().min(0).optional(),
  loanAmount: z.number().min(0),
  overrideLoanAmount: z.boolean(),
  pointsPct: z.number().min(0).max(10).optional(),
  buydown: z.enum(buydownOptions),
  hoaMonthly: z.number().min(0).optional(),
  debtPayoff: z.number().min(0).optional(),
  sellerConcessionsRequested: z.number().min(0).optional(),
});

export type QuoteFormValues = z.infer<typeof quoteFormSchema>;

/**
 * Default form values for a new quote.
 */
export function getDefaultFormValues(name: 'Quote A' | 'Quote B'): QuoteFormValues {
  return {
    id: crypto.randomUUID(),
    name,
    transactionType: 'purchase',
    program: 'conventional',
    termYears: 30,
    fixed: true,
    rate: 6.5, // Display as percentage
    apr: 6.7,
    salesPrice: 400000,
    downPayment: 80000,
    loanAmount: 320000,
    overrideLoanAmount: false,
    pointsPct: 0,
    buydown: 'none',
    hoaMonthly: undefined,
    debtPayoff: undefined,
    sellerConcessionsRequested: undefined,
  };
}

/**
 * Convert form values to domain Quote.
 */
export function formValuesToDomainQuote(
  values: QuoteFormValues
): import('../../domain/types').Quote {
  return {
    id: values.id,
    name: values.name,
    transactionType: values.transactionType,
    program: values.program,
    termYears: values.termYears as import('../../domain/types').TermYears,
    fixed: values.fixed,
    rate: values.rate / 100, // Convert percentage to decimal
    apr: values.apr / 100,
    salesPrice: values.salesPrice,
    downPayment: values.downPayment,
    loanAmount: values.loanAmount,
    overrideLoanAmount: values.overrideLoanAmount,
    pointsPct: values.pointsPct !== undefined ? values.pointsPct / 100 : undefined,
    buydown: values.buydown,
    hoaMonthly: values.hoaMonthly,
    debtPayoff: values.debtPayoff,
    fees: [], // Fees are managed separately in Task 9
    sellerConcessions: values.sellerConcessionsRequested
      ? { requested: values.sellerConcessionsRequested }
      : undefined,
  };
}

/**
 * Convert domain Quote to form values.
 */
export function domainQuoteToFormValues(
  quote: import('../../domain/types').Quote
): QuoteFormValues {
  return {
    id: quote.id,
    name: quote.name,
    transactionType: quote.transactionType,
    program:
      typeof quote.program === 'string'
        ? quote.program
        : 'conventional', // Default for special programs
    termYears: quote.termYears,
    fixed: quote.fixed,
    rate: quote.rate * 100, // Convert decimal to percentage
    apr: quote.apr * 100,
    salesPrice: quote.salesPrice,
    downPayment: quote.downPayment,
    loanAmount: quote.loanAmount,
    overrideLoanAmount: quote.overrideLoanAmount ?? false,
    pointsPct: quote.pointsPct !== undefined ? quote.pointsPct * 100 : undefined,
    buydown: quote.buydown,
    hoaMonthly: quote.hoaMonthly,
    debtPayoff: quote.debtPayoff,
    sellerConcessionsRequested: quote.sellerConcessions?.requested,
  };
}

/**
 * Display labels for transaction types.
 */
export const transactionTypeLabels: Record<TransactionTypeOption, string> = {
  purchase: 'Purchase',
  refinance: 'Refinance',
  cashOutRefi: 'Cash-Out Refinance',
};

/**
 * Display labels for loan programs.
 */
export const loanProgramLabels: Record<LoanProgramOption, string> = {
  conventional: 'Conventional',
  fha: 'FHA',
  va: 'VA',
  usda: 'USDA',
};

/**
 * Display labels for buydown options.
 */
export const buydownLabels: Record<BuydownOption, string> = {
  none: 'None',
  '1-0': '1-0 Buydown',
  '1-1': '1-1 Buydown',
  '2-1': '2-1 Buydown',
  '3-2-1': '3-2-1 Buydown',
};
