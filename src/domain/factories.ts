/**
 * Factory functions for creating default domain objects.
 * These provide sensible defaults for new quotes and scenarios.
 */

import type { Quote, QuoteName, ComparisonScenario, LOProfile, FeeLine } from './types';

/**
 * Generate a unique ID using crypto.randomUUID if available,
 * otherwise fall back to a simple timestamp-based ID.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create a default Quote with sensible defaults for a purchase transaction.
 */
export function createDefaultQuote(name: QuoteName): Quote {
  const salesPrice = 400000;
  const downPayment = 80000; // 20% down

  return {
    id: generateId(),
    name,
    transactionType: 'purchase',
    program: 'conventional',
    termYears: 30,
    fixed: true,
    rate: 0.065, // 6.5%
    apr: 0.067, // 6.7%
    salesPrice,
    downPayment,
    loanAmount: salesPrice - downPayment, // 320000
    overrideLoanAmount: false,
    pointsPct: 0,
    buydown: 'none',
    hoaMonthly: undefined,
    debtPayoff: undefined,
    fees: [],
    sellerConcessions: undefined,
  };
}

/**
 * Create Quote A with defaults.
 */
export function createQuoteA(): Quote {
  return createDefaultQuote('Quote A');
}

/**
 * Create Quote B with defaults.
 */
export function createQuoteB(): Quote {
  return createDefaultQuote('Quote B');
}

/**
 * Create a default comparison scenario with two empty quotes.
 */
export function createDefaultScenario(createdByLOId: string): ComparisonScenario {
  return {
    id: generateId(),
    title: undefined,
    quoteA: createQuoteA(),
    quoteB: createQuoteB(),
    createdByLOId,
    customerEmail: undefined,
  };
}

/**
 * Create a default LO Profile with empty/placeholder values.
 */
export function createDefaultLOProfile(): LOProfile {
  return {
    id: generateId(),
    name: '',
    phone: '',
    website: undefined,
    nmls: '',
    officeAddress: '',
    photoUrl: undefined,
  };
}

/**
 * Create a new fee line item.
 */
export function createFeeLine(
  label: string,
  amount: number,
  category: FeeLine['category'],
  editable: boolean = true
): FeeLine {
  return {
    id: generateId(),
    label,
    amount,
    category,
    editable,
  };
}

/**
 * Create default closing cost fee lines.
 * These are common fees that appear in most transactions.
 */
export function createDefaultClosingCostFees(): FeeLine[] {
  return [
    createFeeLine('Origination Fee', 0, 'closingCosts', true),
    createFeeLine('Appraisal Fee', 500, 'closingCosts', true),
    createFeeLine('Credit Report', 50, 'closingCosts', true),
    createFeeLine('Title Insurance', 0, 'closingCosts', true),
    createFeeLine('Recording Fees', 150, 'closingCosts', true),
  ];
}

/**
 * Create default prepaid fee lines.
 */
export function createDefaultPrepaidFees(): FeeLine[] {
  return [
    createFeeLine('Property Taxes (6 months)', 0, 'prepaids', true),
    createFeeLine('Homeowners Insurance (12 months)', 0, 'prepaids', true),
    createFeeLine('Prepaid Interest', 0, 'prepaids', true),
  ];
}

/**
 * Create a Quote A with common default fees populated.
 */
export function createQuoteAWithFees(): Quote {
  const quote = createQuoteA();
  quote.fees = [...createDefaultClosingCostFees(), ...createDefaultPrepaidFees()];
  return quote;
}

/**
 * Create a Quote B with common default fees populated.
 */
export function createQuoteBWithFees(): Quote {
  const quote = createQuoteB();
  quote.fees = [...createDefaultClosingCostFees(), ...createDefaultPrepaidFees()];
  return quote;
}
