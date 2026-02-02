/**
 * Seller concessions rule engine and warnings.
 *
 * Computes maximum seller-paid concessions per loan program and LTV,
 * and emits warnings when requested concessions exceed allowed limits.
 *
 * Rules (MVP):
 * - Conventional primary/second home: LTV>90% => 3%; 75%<LTV<=90% => 6%; LTV<=75% => 9%
 * - Conventional investment: 2%
 * - FHA: 6%
 * - USDA: 6%
 * - VA: 4% conservative cap (special handling for buydowns and discount points)
 */

import type {
  Quote,
  LoanProgram,
  StandardLoanProgram,
} from '../domain/types';
import { isSpecialProgram } from '../domain/types';
import { ltv as calculateLtv, roundTo, roundToCents } from '../finance/core';

// ============================================================================
// Types
// ============================================================================

/**
 * Property type for conventional loans.
 * Investment properties have stricter concession limits.
 */
export type PropertyType = 'primaryResidence' | 'secondHome' | 'investment';

/**
 * Input for computing maximum seller concessions.
 */
export interface SellerConcessionInput {
  /** The loan program */
  program: LoanProgram;
  /** Sales price of the property */
  salesPrice: number;
  /** Loan amount */
  loanAmount: number;
  /** Property type (defaults to primaryResidence for non-conventional) */
  propertyType?: PropertyType;
}

/**
 * Result of computing maximum seller concessions.
 */
export interface SellerConcessionMax {
  /** Maximum allowed concession amount in dollars */
  maxAmount: number;
  /** Maximum as a percentage of sales price */
  maxPct: number;
  /** The LTV used in calculation */
  ltv: number;
  /** Human-readable explanation of the rule applied */
  ruleDescription: string;
}

/**
 * Result of validating seller concessions.
 */
export interface SellerConcessionValidation {
  /** Maximum allowed concession amount */
  maxAllowed: number;
  /** Whether requested exceeds maximum */
  exceeds: boolean;
  /** Amount over the limit (0 if not exceeding) */
  overage: number;
  /** Warning messages for UI display */
  messages: string[];
  /** The computed max details */
  details: SellerConcessionMax;
}

// ============================================================================
// Rule Tables
// ============================================================================

/**
 * LTV bands for conventional loans.
 */
const CONVENTIONAL_LTV_BANDS = {
  /** LTV > 90% */
  highLtv: { threshold: 0.9, pct: 0.03 },
  /** 75% < LTV <= 90% */
  midLtv: { threshold: 0.75, pct: 0.06 },
  /** LTV <= 75% */
  lowLtv: { pct: 0.09 },
} as const;

/**
 * Fixed percentages by program type.
 */
const PROGRAM_LIMITS: Record<StandardLoanProgram, number> = {
  conventional: 0.09, // Max possible, actual depends on LTV
  fha: 0.06,
  usda: 0.06,
  va: 0.04, // Conservative cap
};

/**
 * Investment property limit (applies to conventional only).
 */
const INVESTMENT_LIMIT = 0.02;

/**
 * Default conservative limit when data is missing.
 */
const CONSERVATIVE_DEFAULT_PCT = 0.02;

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Get the conventional loan concession limit based on LTV.
 *
 * @param ltvRatio - The loan-to-value ratio (decimal)
 * @returns Maximum concession percentage
 */
function getConventionalLimitByLtv(ltvRatio: number): number {
  if (ltvRatio > CONVENTIONAL_LTV_BANDS.highLtv.threshold) {
    return CONVENTIONAL_LTV_BANDS.highLtv.pct; // 3%
  }
  if (ltvRatio > CONVENTIONAL_LTV_BANDS.midLtv.threshold) {
    return CONVENTIONAL_LTV_BANDS.midLtv.pct; // 6%
  }
  return CONVENTIONAL_LTV_BANDS.lowLtv.pct; // 9%
}

/**
 * Get LTV band description for conventional loans.
 *
 * @param ltvRatio - The loan-to-value ratio (decimal)
 * @returns Human-readable LTV band description
 */
function getLtvBandDescription(ltvRatio: number): string {
  const pct = roundTo(ltvRatio * 100, 1);
  if (ltvRatio > CONVENTIONAL_LTV_BANDS.highLtv.threshold) {
    return `LTV ${pct}% (>90%)`;
  }
  if (ltvRatio > CONVENTIONAL_LTV_BANDS.midLtv.threshold) {
    return `LTV ${pct}% (75%-90%)`;
  }
  return `LTV ${pct}% (≤75%)`;
}

/**
 * Get the standard loan program code from a LoanProgram.
 * Returns null for special programs.
 */
function getStandardProgram(program: LoanProgram): StandardLoanProgram | null {
  if (isSpecialProgram(program)) {
    return null;
  }
  return program;
}

/**
 * Compute the maximum allowed seller concessions for a quote.
 *
 * Uses program-specific rules and LTV to determine the limit.
 * Defaults to conservative 2% if data is missing.
 *
 * @param input - Input containing program, sales price, loan amount, and property type
 * @returns Maximum concession details
 */
export function computeMaxSellerConcessions(
  input: SellerConcessionInput
): SellerConcessionMax {
  const { program, salesPrice, loanAmount, propertyType = 'primaryResidence' } = input;

  // Handle missing or invalid data with conservative default
  if (salesPrice <= 0 || loanAmount <= 0) {
    return {
      maxAmount: 0,
      maxPct: CONSERVATIVE_DEFAULT_PCT,
      ltv: 0,
      ruleDescription: 'Missing sales price or loan amount; using conservative limit',
    };
  }

  const ltvRatio = calculateLtv(loanAmount, salesPrice);
  const standardProgram = getStandardProgram(program);

  // Special programs get conservative default
  if (standardProgram === null) {
    const maxPct = CONSERVATIVE_DEFAULT_PCT;
    return {
      maxAmount: roundToCents(salesPrice * maxPct),
      maxPct,
      ltv: ltvRatio,
      ruleDescription: `Special program: conservative ${maxPct * 100}% limit`,
    };
  }

  let maxPct: number;
  let ruleDescription: string;

  switch (standardProgram) {
    case 'conventional':
      if (propertyType === 'investment') {
        maxPct = INVESTMENT_LIMIT;
        ruleDescription = `Conventional investment property: ${maxPct * 100}% limit`;
      } else {
        maxPct = getConventionalLimitByLtv(ltvRatio);
        const ltvDesc = getLtvBandDescription(ltvRatio);
        ruleDescription = `Conventional ${propertyType}: ${ltvDesc} → ${maxPct * 100}% limit`;
      }
      break;

    case 'fha':
      maxPct = PROGRAM_LIMITS.fha;
      ruleDescription = `FHA: ${maxPct * 100}% limit`;
      break;

    case 'usda':
      maxPct = PROGRAM_LIMITS.usda;
      ruleDescription = `USDA: ${maxPct * 100}% limit`;
      break;

    case 'va':
      maxPct = PROGRAM_LIMITS.va;
      ruleDescription = `VA: ${maxPct * 100}% limit (excludes discount points and standard closing costs)`;
      break;

    default:
      maxPct = CONSERVATIVE_DEFAULT_PCT;
      ruleDescription = `Unknown program: conservative ${maxPct * 100}% limit`;
  }

  return {
    maxAmount: roundToCents(salesPrice * maxPct),
    maxPct,
    ltv: ltvRatio,
    ruleDescription,
  };
}

/**
 * Compute maximum seller concessions from a Quote.
 *
 * Convenience wrapper that extracts values from a Quote object.
 *
 * @param quote - The quote to evaluate
 * @param propertyType - Property type (defaults to primaryResidence)
 * @returns Maximum concession details
 */
export function computeMax(
  quote: Quote,
  propertyType: PropertyType = 'primaryResidence'
): SellerConcessionMax {
  return computeMaxSellerConcessions({
    program: quote.program,
    salesPrice: quote.salesPrice ?? 0,
    loanAmount: quote.loanAmount,
    propertyType,
  });
}

/**
 * Validate seller concessions against program limits.
 *
 * Returns validation result with warning messages when exceeded.
 *
 * @param quote - The quote to validate
 * @param propertyType - Property type (defaults to primaryResidence)
 * @returns Validation result with messages
 */
export function validateSellerPays(
  quote: Quote,
  propertyType: PropertyType = 'primaryResidence'
): SellerConcessionValidation {
  const details = computeMax(quote, propertyType);
  const requested = quote.sellerConcessions?.requested ?? 0;

  const exceeds = requested > details.maxAmount;
  const overage = exceeds ? roundToCents(requested - details.maxAmount) : 0;

  const messages: string[] = [];

  if (exceeds) {
    const requestedFormatted = formatCurrency(requested);
    const maxFormatted = formatCurrency(details.maxAmount);
    const overageFormatted = formatCurrency(overage);
    const pctFormatted = (details.maxPct * 100).toFixed(0);

    messages.push(
      `Seller concessions of ${requestedFormatted} exceed the ${pctFormatted}% limit of ${maxFormatted} by ${overageFormatted}.`
    );

    // Program-specific guidance
    if (isVaProgram(quote.program)) {
      messages.push(
        'VA allows discount points and customary closing costs in addition to the 4% limit. Consider adjusting which items are counted as concessions.'
      );
    }

    messages.push(details.ruleDescription);
  }

  return {
    maxAllowed: details.maxAmount,
    exceeds,
    overage,
    messages,
    details,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if a program is VA.
 */
export function isVaProgram(program: LoanProgram): boolean {
  return !isSpecialProgram(program) && program === 'va';
}

/**
 * Check if a program is FHA.
 */
export function isFhaProgram(program: LoanProgram): boolean {
  return !isSpecialProgram(program) && program === 'fha';
}

/**
 * Check if a program is USDA.
 */
export function isUsdaProgram(program: LoanProgram): boolean {
  return !isSpecialProgram(program) && program === 'usda';
}

/**
 * Check if a program is conventional.
 */
export function isConventionalProgram(program: LoanProgram): boolean {
  return !isSpecialProgram(program) && program === 'conventional';
}

/**
 * Format currency for display.
 *
 * @param amount - Dollar amount
 * @returns Formatted string (e.g., "$1,234.56")
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

/**
 * Get the allowed concession percentage for a program at a given LTV.
 * Useful for UI display without full calculation.
 *
 * @param program - The loan program
 * @param ltvRatio - The LTV ratio (decimal)
 * @param propertyType - Property type
 * @returns Maximum percentage as decimal
 */
export function getAllowedPct(
  program: LoanProgram,
  ltvRatio: number,
  propertyType: PropertyType = 'primaryResidence'
): number {
  const standardProgram = getStandardProgram(program);

  if (standardProgram === null) {
    return CONSERVATIVE_DEFAULT_PCT;
  }

  switch (standardProgram) {
    case 'conventional':
      if (propertyType === 'investment') {
        return INVESTMENT_LIMIT;
      }
      return getConventionalLimitByLtv(ltvRatio);

    case 'fha':
      return PROGRAM_LIMITS.fha;

    case 'usda':
      return PROGRAM_LIMITS.usda;

    case 'va':
      return PROGRAM_LIMITS.va;

    default:
      return CONSERVATIVE_DEFAULT_PCT;
  }
}
