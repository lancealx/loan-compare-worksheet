/**
 * Scenario comparison analysis utilities.
 *
 * Computes badges for better payment/cash-to-close and provides
 * plain language tradeoff analysis with break-even time.
 */

import type { Quote } from '../domain/types';
import {
  monthlyPayment,
  piti,
  calculateCashToClose,
  computeBuydownSchedule,
} from '../finance';

// ============================================================================
// Types
// ============================================================================

/**
 * Which quote is better for a given metric.
 */
export type Winner = 'A' | 'B' | 'tie';

/**
 * Comparison badge result for a single metric.
 */
export interface ComparisonBadge {
  /** Which quote wins for this metric */
  winner: Winner;
  /** The winning quote's value */
  winnerValue: number;
  /** The difference between quotes */
  difference: number;
}

/**
 * PITI calculation result for comparison purposes.
 */
export interface PITIResult {
  /** Monthly P&I payment */
  pAndI: number;
  /** Estimated monthly PITI */
  piti: number;
}

/**
 * Break-even analysis result.
 */
export interface BreakEvenResult {
  /** Number of months to break even, or null if no break-even */
  months: number | null;
  /** Which quote has higher upfront costs */
  higherUpfrontQuote: Winner;
  /** Which quote has higher monthly payment */
  higherPaymentQuote: Winner;
  /** Difference in upfront costs (higher - lower) */
  upfrontDifference: number;
  /** Difference in monthly payment (higher - lower) */
  monthlySavings: number;
}

/**
 * Complete comparison analysis between two quotes.
 */
export interface ComparisonAnalysis {
  /** Badge for better monthly payment */
  betterPayment: ComparisonBadge;
  /** Badge for better cash-to-close */
  betterCashToClose: ComparisonBadge;
  /** Break-even analysis */
  breakEven: BreakEvenResult;
  /** Plain language explanation string */
  explanation: string;
  /** PITI values for both quotes */
  pitiA: PITIResult;
  pitiB: PITIResult;
  /** Cash-to-close values for both quotes */
  cashToCloseA: number;
  cashToCloseB: number;
}

// ============================================================================
// Default estimates for PITI calculation
// ============================================================================

/** Default annual property tax rate (1.25%) */
const DEFAULT_TAX_RATE = 0.0125;

/** Default annual insurance rate (0.35%) */
const DEFAULT_INSURANCE_RATE = 0.0035;

// ============================================================================
// Calculation Utilities
// ============================================================================

/**
 * Calculate PITI for a quote using default estimates if not provided.
 *
 * @param quote - The quote to calculate PITI for
 * @param monthlyTax - Optional monthly property tax
 * @param monthlyInsurance - Optional monthly insurance
 * @returns PITI calculation result
 */
export function calculatePITI(
  quote: Quote,
  monthlyTax?: number,
  monthlyInsurance?: number
): PITIResult {
  const termMonths = quote.termYears * 12;
  const pAndI = monthlyPayment(quote.loanAmount, quote.rate, termMonths);

  // Estimate tax and insurance if not provided
  const propertyValue = quote.salesPrice ?? quote.loanAmount;
  const estimatedMonthlyTax =
    monthlyTax ?? (propertyValue * DEFAULT_TAX_RATE) / 12;
  const estimatedMonthlyInsurance =
    monthlyInsurance ?? (propertyValue * DEFAULT_INSURANCE_RATE) / 12;

  const totalPITI = piti({
    pAndI,
    monthlyTax: estimatedMonthlyTax,
    monthlyInsurance: estimatedMonthlyInsurance,
    hoaMonthly: quote.hoaMonthly,
  });

  return {
    pAndI,
    piti: totalPITI,
  };
}

/**
 * Calculate cash-to-close for a quote, including buydown subsidy.
 *
 * @param quote - The quote to calculate cash-to-close for
 * @returns Cash-to-close amount
 */
export function calculateQuoteCashToClose(quote: Quote): number {
  const termMonths = quote.termYears * 12;

  // Calculate buydown subsidy if applicable
  let buydownSubsidy = 0;
  if (quote.buydown !== 'none') {
    const schedule = computeBuydownSchedule({
      baseRate: quote.rate,
      buydownType: quote.buydown,
      termMonths,
      principal: quote.loanAmount,
    });
    buydownSubsidy = schedule.totalSubsidy;
  }

  const result = calculateCashToClose({
    quote,
    buydownSubsidy,
  });

  return result.cashToClose;
}

// ============================================================================
// Comparison Functions
// ============================================================================

/**
 * Determine which quote has the better (lower) monthly payment.
 *
 * @param pitiA - PITI for Quote A
 * @param pitiB - PITI for Quote B
 * @returns Comparison badge for better payment
 */
export function compareBetterPayment(
  pitiA: number,
  pitiB: number
): ComparisonBadge {
  const difference = Math.abs(pitiA - pitiB);

  if (pitiA < pitiB) {
    return {
      winner: 'A',
      winnerValue: pitiA,
      difference,
    };
  } else if (pitiB < pitiA) {
    return {
      winner: 'B',
      winnerValue: pitiB,
      difference,
    };
  }

  return {
    winner: 'tie',
    winnerValue: pitiA,
    difference: 0,
  };
}

/**
 * Determine which quote has the better (lower) cash-to-close.
 *
 * @param cashToCloseA - Cash-to-close for Quote A
 * @param cashToCloseB - Cash-to-close for Quote B
 * @returns Comparison badge for better cash-to-close
 */
export function compareBetterCashToClose(
  cashToCloseA: number,
  cashToCloseB: number
): ComparisonBadge {
  const difference = Math.abs(cashToCloseA - cashToCloseB);

  if (cashToCloseA < cashToCloseB) {
    return {
      winner: 'A',
      winnerValue: cashToCloseA,
      difference,
    };
  } else if (cashToCloseB < cashToCloseA) {
    return {
      winner: 'B',
      winnerValue: cashToCloseB,
      difference,
    };
  }

  return {
    winner: 'tie',
    winnerValue: cashToCloseA,
    difference: 0,
  };
}

/**
 * Calculate break-even months for the scenario where one quote has
 * higher upfront costs but lower monthly payments.
 *
 * Formula:
 * breakEvenMonths = ceil(diffUpfront / monthlySavings)
 *
 * @param cashToCloseA - Cash-to-close for Quote A
 * @param cashToCloseB - Cash-to-close for Quote B
 * @param pitiA - Monthly PITI for Quote A
 * @param pitiB - Monthly PITI for Quote B
 * @returns Break-even analysis result
 */
export function calculateBreakEven(
  cashToCloseA: number,
  cashToCloseB: number,
  pitiA: number,
  pitiB: number
): BreakEvenResult {
  // Determine which quote has higher upfront and higher payment
  const higherUpfrontQuote: Winner =
    cashToCloseA > cashToCloseB ? 'A' : cashToCloseA < cashToCloseB ? 'B' : 'tie';
  const higherPaymentQuote: Winner =
    pitiA > pitiB ? 'A' : pitiA < pitiB ? 'B' : 'tie';

  const upfrontDifference = Math.abs(cashToCloseA - cashToCloseB);
  const paymentDifference = Math.abs(pitiA - pitiB);

  // Break-even only makes sense when one quote has higher upfront but lower payment
  // i.e., the tradeoff scenario where paying more upfront saves money monthly
  if (higherUpfrontQuote === 'tie' || higherPaymentQuote === 'tie') {
    return {
      months: null,
      higherUpfrontQuote,
      higherPaymentQuote,
      upfrontDifference,
      monthlySavings: paymentDifference,
    };
  }

  // If the quote with higher upfront also has higher payment, no meaningful break-even
  // (one quote is simply worse in both dimensions)
  if (higherUpfrontQuote === higherPaymentQuote) {
    return {
      months: null,
      higherUpfrontQuote,
      higherPaymentQuote,
      upfrontDifference,
      monthlySavings: paymentDifference,
    };
  }

  // Calculate break-even months
  if (paymentDifference <= 0) {
    return {
      months: null,
      higherUpfrontQuote,
      higherPaymentQuote,
      upfrontDifference,
      monthlySavings: 0,
    };
  }

  const months = Math.ceil(upfrontDifference / paymentDifference);

  return {
    months,
    higherUpfrontQuote,
    higherPaymentQuote,
    upfrontDifference,
    monthlySavings: paymentDifference,
  };
}

// ============================================================================
// Explanation Generation
// ============================================================================

/**
 * Format a number as currency.
 */
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format a number with proper pluralization for months.
 */
function formatMonths(months: number): string {
  return months === 1 ? '1 month' : `${months} months`;
}

/**
 * Format months as years and months for longer durations.
 */
function formatDuration(months: number): string {
  if (months < 12) {
    return formatMonths(months);
  }

  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;

  if (remainingMonths === 0) {
    return years === 1 ? '1 year' : `${years} years`;
  }

  const yearPart = years === 1 ? '1 year' : `${years} years`;
  const monthPart = formatMonths(remainingMonths);

  return `${yearPart} and ${monthPart}`;
}

/**
 * Get the quote name for display.
 */
function getQuoteName(winner: Winner): string {
  return winner === 'A' ? 'Quote A' : 'Quote B';
}

/**
 * Generate a plain language explanation of the comparison analysis.
 *
 * @param analysis - The comparison analysis (without explanation)
 * @returns Plain language explanation string
 */
export function generateExplanation(
  betterPayment: ComparisonBadge,
  betterCashToClose: ComparisonBadge,
  breakEven: BreakEvenResult
): string {
  // Handle tie cases
  if (betterPayment.winner === 'tie' && betterCashToClose.winner === 'tie') {
    return 'Both quotes have the same monthly payment and cash-to-close.';
  }

  if (betterPayment.winner === 'tie') {
    const lowerUpfrontQuote = betterCashToClose.winner;
    return `Both quotes have the same monthly payment. ${getQuoteName(lowerUpfrontQuote)} has ${formatCurrency(betterCashToClose.difference)} lower upfront costs.`;
  }

  if (betterCashToClose.winner === 'tie') {
    const lowerPaymentQuote = betterPayment.winner;
    return `Both quotes have the same cash-to-close. ${getQuoteName(lowerPaymentQuote)} has ${formatCurrency(betterPayment.difference)} lower monthly payment.`;
  }

  // Both have clear winners
  const lowerPaymentQuote = betterPayment.winner;
  const lowerUpfrontQuote = betterCashToClose.winner;

  // Same quote wins both
  if (lowerPaymentQuote === lowerUpfrontQuote) {
    return `${getQuoteName(lowerPaymentQuote)} has both lower monthly payment (${formatCurrency(betterPayment.difference)} less) and lower upfront costs (${formatCurrency(betterCashToClose.difference)} less).`;
  }

  // Tradeoff scenario
  const lowerPaymentHigherUpfront = lowerPaymentQuote;

  if (breakEven.months === null) {
    return `${getQuoteName(lowerUpfrontQuote)} has ${formatCurrency(betterCashToClose.difference)} lower upfront costs but ${formatCurrency(betterPayment.difference)} higher monthly payment.`;
  }

  return `${getQuoteName(lowerPaymentHigherUpfront)} has ${formatCurrency(betterCashToClose.difference)} higher upfront costs but ${formatCurrency(betterPayment.difference)} lower monthly payment. You would break even in ${formatDuration(breakEven.months)}.`;
}

// ============================================================================
// Main Comparison Function
// ============================================================================

/**
 * Perform complete comparison analysis between two quotes.
 *
 * @param quoteA - Quote A
 * @param quoteB - Quote B
 * @returns Complete comparison analysis
 */
export function compareQuotes(quoteA: Quote, quoteB: Quote): ComparisonAnalysis {
  // Calculate PITI for both quotes
  const pitiA = calculatePITI(quoteA);
  const pitiB = calculatePITI(quoteB);

  // Calculate cash-to-close for both quotes
  const cashToCloseA = calculateQuoteCashToClose(quoteA);
  const cashToCloseB = calculateQuoteCashToClose(quoteB);

  // Compare payment and cash-to-close
  const betterPayment = compareBetterPayment(pitiA.piti, pitiB.piti);
  const betterCashToClose = compareBetterCashToClose(cashToCloseA, cashToCloseB);

  // Calculate break-even
  const breakEven = calculateBreakEven(
    cashToCloseA,
    cashToCloseB,
    pitiA.piti,
    pitiB.piti
  );

  // Generate explanation
  const explanation = generateExplanation(
    betterPayment,
    betterCashToClose,
    breakEven
  );

  return {
    betterPayment,
    betterCashToClose,
    breakEven,
    explanation,
    pitiA,
    pitiB,
    cashToCloseA,
    cashToCloseB,
  };
}
