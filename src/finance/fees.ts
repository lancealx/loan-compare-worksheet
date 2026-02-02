/**
 * Fee modeling and cash-to-close calculations.
 *
 * Computes itemized totals for closing costs, prepaids, attorney fees, and other fees.
 * Provides cash-to-close calculations for purchase and refinance transactions.
 */

import type {
  Quote,
  FeeLine,
  FeeCategory,
  TransactionType,
} from '../domain/types';
import { roundToCents, pointsCost as calcPointsCost } from './core';

// ============================================================================
// Types
// ============================================================================

/**
 * Totals grouped by fee category.
 */
export interface FeeTotalsByCategory {
  closingCosts: number;
  prepaids: number;
  attorney: number;
  other: number;
}

/**
 * Complete fee breakdown result.
 */
export interface FeeBreakdown {
  /** Totals grouped by category */
  totalsByCategory: FeeTotalsByCategory;
  /** Cost of discount points */
  pointsCost: number;
  /** Total of prepaid items (taxes, insurance) */
  prepaidsTotal: number;
  /** Total closing costs (excluding prepaids) */
  closingCostsTotal: number;
  /** Total attorney fees */
  attorneyTotal: number;
  /** Total other fees */
  otherTotal: number;
  /** Grand total of all fees (excluding points and buydown subsidy) */
  grandTotal: number;
}

/**
 * Input for cash-to-close calculation.
 */
export interface CashToCloseInput {
  /** The quote containing transaction details and fees */
  quote: Quote;
  /** Buydown subsidy amount (if paid upfront) */
  buydownSubsidy?: number;
  /** Maximum allowed seller concessions (for validation purposes) */
  sellerConcessionMax?: number;
}

/**
 * Cash-to-close calculation result.
 */
export interface CashToCloseResult {
  /** Down payment (purchase only) */
  downPayment: number;
  /** Total closing costs */
  closingCostsTotal: number;
  /** Total prepaids */
  prepaidsTotal: number;
  /** Cost of discount points */
  pointsCost: number;
  /** Buydown subsidy (if paid upfront) */
  buydownSubsidy: number;
  /** Seller concessions applied (capped at max if provided) */
  sellerConcessions: number;
  /** Total cash needed to close */
  cashToClose: number;
  /** Debt payoff amount (refinance only) */
  debtPayoff: number;
  /** Effective loan amount used in calculation */
  effectiveLoanAmount: number;
}

// ============================================================================
// Category Totals and Summing Utilities
// ============================================================================

/**
 * Group fee lines by their category.
 *
 * @param fees - Array of fee lines
 * @returns Object mapping categories to their fee lines
 */
export function groupFeesByCategory(
  fees: FeeLine[]
): Record<FeeCategory, FeeLine[]> {
  const groups: Record<FeeCategory, FeeLine[]> = {
    closingCosts: [],
    prepaids: [],
    attorney: [],
    other: [],
  };

  for (const fee of fees) {
    groups[fee.category].push(fee);
  }

  return groups;
}

/**
 * Sum fee amounts for a specific category.
 *
 * @param fees - Array of fee lines
 * @param category - Category to sum
 * @returns Total amount for the category
 */
export function sumFeesByCategory(
  fees: FeeLine[],
  category: FeeCategory
): number {
  return roundToCents(
    fees
      .filter((fee) => fee.category === category)
      .reduce((sum, fee) => sum + fee.amount, 0)
  );
}

/**
 * Calculate totals for each fee category.
 *
 * @param fees - Array of fee lines
 * @returns Object with totals for each category
 */
export function calculateCategoryTotals(fees: FeeLine[]): FeeTotalsByCategory {
  return {
    closingCosts: sumFeesByCategory(fees, 'closingCosts'),
    prepaids: sumFeesByCategory(fees, 'prepaids'),
    attorney: sumFeesByCategory(fees, 'attorney'),
    other: sumFeesByCategory(fees, 'other'),
  };
}

/**
 * Calculate the grand total of all fees.
 *
 * @param fees - Array of fee lines
 * @returns Grand total of all fee amounts
 */
export function sumAllFees(fees: FeeLine[]): number {
  return roundToCents(fees.reduce((sum, fee) => sum + fee.amount, 0));
}

// ============================================================================
// Fee Breakdown Calculation
// ============================================================================

/**
 * Calculate complete fee breakdown from a quote.
 *
 * @param quote - The quote containing fees and loan details
 * @returns Complete fee breakdown
 */
export function calculateFeeBreakdown(quote: Quote): FeeBreakdown {
  const totals = calculateCategoryTotals(quote.fees);
  const points = calcPointsCost(quote.loanAmount, quote.pointsPct ?? 0);

  return {
    totalsByCategory: totals,
    pointsCost: points,
    prepaidsTotal: totals.prepaids,
    closingCostsTotal: totals.closingCosts,
    attorneyTotal: totals.attorney,
    otherTotal: totals.other,
    grandTotal: roundToCents(
      totals.closingCosts + totals.prepaids + totals.attorney + totals.other
    ),
  };
}

// ============================================================================
// Cash-to-Close Calculations
// ============================================================================

/**
 * Calculate effective loan amount based on transaction type and override settings.
 *
 * For purchase: loanAmount = salesPrice - downPayment (unless override)
 * For refinance: loanAmount is typically the payoff + costs
 *
 * @param quote - The quote
 * @returns Effective loan amount
 */
export function getEffectiveLoanAmount(quote: Quote): number {
  if (quote.overrideLoanAmount) {
    return quote.loanAmount;
  }

  if (quote.transactionType === 'purchase') {
    const salesPrice = quote.salesPrice ?? 0;
    const downPayment = quote.downPayment ?? 0;
    return roundToCents(Math.max(0, salesPrice - downPayment));
  }

  // For refinance, use the provided loan amount
  return quote.loanAmount;
}

/**
 * Calculate cash-to-close for a purchase transaction.
 *
 * Formula:
 * cashToClose = downPayment + closingCosts + prepaids + points + buydownSubsidy
 *              - min(sellerConcessions, sellerMax)
 *
 * @param input - Cash-to-close input parameters
 * @returns Cash-to-close calculation result
 */
export function calculatePurchaseCashToClose(
  input: CashToCloseInput
): CashToCloseResult {
  const { quote, buydownSubsidy = 0, sellerConcessionMax } = input;

  const breakdown = calculateFeeBreakdown(quote);
  const downPayment = quote.downPayment ?? 0;
  const requestedConcessions = quote.sellerConcessions?.requested ?? 0;

  // Cap seller concessions at maximum if provided
  const maxConcessions =
    sellerConcessionMax !== undefined
      ? sellerConcessionMax
      : Number.POSITIVE_INFINITY;
  const sellerConcessions = Math.min(requestedConcessions, maxConcessions);

  const effectiveLoanAmount = getEffectiveLoanAmount(quote);

  // Calculate points based on effective loan amount
  const points = calcPointsCost(effectiveLoanAmount, quote.pointsPct ?? 0);

  // Total before seller concessions
  const totalBeforeConcessions = roundToCents(
    downPayment +
      breakdown.closingCostsTotal +
      breakdown.prepaidsTotal +
      breakdown.attorneyTotal +
      breakdown.otherTotal +
      points +
      buydownSubsidy
  );

  // Cash to close cannot go below $0
  const cashToClose = Math.max(
    0,
    roundToCents(totalBeforeConcessions - sellerConcessions)
  );

  return {
    downPayment,
    closingCostsTotal: breakdown.closingCostsTotal,
    prepaidsTotal: breakdown.prepaidsTotal,
    pointsCost: points,
    buydownSubsidy,
    sellerConcessions,
    cashToClose,
    debtPayoff: 0,
    effectiveLoanAmount,
  };
}

/**
 * Calculate cash-to-close for a refinance transaction.
 *
 * Formula:
 * cashToClose = max(0, closingCosts + prepaids + points + buydownSubsidy - credits)
 *
 * For cash-out refinance, borrower receives cash; for rate-term, costs may be rolled in.
 *
 * @param input - Cash-to-close input parameters
 * @returns Cash-to-close calculation result
 */
export function calculateRefinanceCashToClose(
  input: CashToCloseInput
): CashToCloseResult {
  const { quote, buydownSubsidy = 0, sellerConcessionMax } = input;

  const breakdown = calculateFeeBreakdown(quote);
  const debtPayoff = quote.debtPayoff ?? 0;
  const requestedConcessions = quote.sellerConcessions?.requested ?? 0;

  // For refinance, "seller concessions" are typically lender credits
  const maxConcessions =
    sellerConcessionMax !== undefined
      ? sellerConcessionMax
      : Number.POSITIVE_INFINITY;
  const credits = Math.min(requestedConcessions, maxConcessions);

  const effectiveLoanAmount = getEffectiveLoanAmount(quote);
  const points = calcPointsCost(effectiveLoanAmount, quote.pointsPct ?? 0);

  // Total costs
  const totalCosts = roundToCents(
    breakdown.closingCostsTotal +
      breakdown.prepaidsTotal +
      breakdown.attorneyTotal +
      breakdown.otherTotal +
      points +
      buydownSubsidy
  );

  // Cash to close for refinance (cannot go below $0)
  const cashToClose = Math.max(0, roundToCents(totalCosts - credits));

  return {
    downPayment: 0,
    closingCostsTotal: breakdown.closingCostsTotal,
    prepaidsTotal: breakdown.prepaidsTotal,
    pointsCost: points,
    buydownSubsidy,
    sellerConcessions: credits,
    cashToClose,
    debtPayoff,
    effectiveLoanAmount,
  };
}

/**
 * Calculate cash-to-close based on transaction type.
 * Automatically routes to purchase or refinance calculation.
 *
 * @param input - Cash-to-close input parameters
 * @returns Cash-to-close calculation result
 */
export function calculateCashToClose(
  input: CashToCloseInput
): CashToCloseResult {
  const { quote } = input;

  if (quote.transactionType === 'purchase') {
    return calculatePurchaseCashToClose(input);
  }

  // Both 'refinance' and 'cashOutRefi' use the refinance calculation
  return calculateRefinanceCashToClose(input);
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if transaction type is a refinance (either regular or cash-out).
 *
 * @param transactionType - The transaction type
 * @returns True if refinance transaction
 */
export function isRefinance(transactionType: TransactionType): boolean {
  return transactionType === 'refinance' || transactionType === 'cashOutRefi';
}

/**
 * Check if transaction type is a purchase.
 *
 * @param transactionType - The transaction type
 * @returns True if purchase transaction
 */
export function isPurchase(transactionType: TransactionType): boolean {
  return transactionType === 'purchase';
}

/**
 * Calculate effective seller concessions (capped at maximum).
 *
 * @param requested - Requested concession amount
 * @param max - Maximum allowed concession
 * @returns Effective concession amount
 */
export function effectiveSellerConcessions(
  requested: number,
  max?: number
): number {
  if (max === undefined) return requested;
  return Math.min(requested, max);
}
