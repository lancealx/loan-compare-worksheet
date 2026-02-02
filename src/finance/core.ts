/**
 * Core finance utilities for mortgage calculations.
 * All functions are pure and tested.
 */

/**
 * Amortization row representing a single month in the schedule.
 */
export interface AmortRow {
  month: number;
  interest: number;
  principal: number;
  balance: number;
}

/**
 * Input for PITI calculation.
 */
export interface PITIInput {
  pAndI: number;
  monthlyTax: number;
  monthlyInsurance: number;
  hoaMonthly?: number;
}

// ============================================================================
// Number-safe helpers for currency operations
// ============================================================================

/**
 * Convert dollars to cents (integer).
 * Rounds to avoid floating point issues.
 */
export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Convert cents to dollars.
 */
export function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * Round a number to the specified decimal places.
 */
export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Round to cents (2 decimal places) for currency values.
 */
export function roundToCents(value: number): number {
  return roundTo(value, 2);
}

// ============================================================================
// Core mortgage calculations
// ============================================================================

/**
 * Calculate the monthly principal and interest payment.
 *
 * Uses the standard amortization formula:
 * M = P * [r(1+r)^n] / [(1+r)^n - 1]
 *
 * Where:
 * - M = monthly payment
 * - P = principal (loan amount)
 * - r = monthly interest rate (annual rate / 12)
 * - n = total number of months
 *
 * @param principal - The loan principal amount
 * @param annualRate - Annual interest rate as decimal (e.g., 0.065 for 6.5%)
 * @param termMonths - Total number of months in the loan term
 * @returns Monthly P&I payment rounded to cents
 */
export function monthlyPayment(
  principal: number,
  annualRate: number,
  termMonths: number
): number {
  if (principal <= 0) return 0;
  if (termMonths <= 0) return 0;

  // Handle zero interest rate
  if (annualRate === 0) {
    return roundToCents(principal / termMonths);
  }

  const monthlyRate = annualRate / 12;
  const factor = Math.pow(1 + monthlyRate, termMonths);
  const payment = (principal * monthlyRate * factor) / (factor - 1);

  return roundToCents(payment);
}

/**
 * Generate an amortization schedule.
 *
 * @param principal - The loan principal amount
 * @param annualRate - Annual interest rate as decimal
 * @param termMonths - Total number of months in the loan term
 * @param maxRows - Maximum number of rows to return (default: 60 for performance)
 * @returns Array of amortization rows
 */
export function amortizationSchedule(
  principal: number,
  annualRate: number,
  termMonths: number,
  maxRows: number = 60
): AmortRow[] {
  if (principal <= 0 || termMonths <= 0) return [];

  const payment = monthlyPayment(principal, annualRate, termMonths);
  const monthlyRate = annualRate / 12;
  const schedule: AmortRow[] = [];
  let balance = principal;
  const rowsToGenerate = Math.min(termMonths, maxRows);

  for (let month = 1; month <= rowsToGenerate; month++) {
    const interest = roundToCents(balance * monthlyRate);
    const principalPaid = roundToCents(payment - interest);
    balance = roundToCents(Math.max(0, balance - principalPaid));

    // Adjust for final payment rounding
    if (month === termMonths && balance < principalPaid) {
      schedule.push({
        month,
        interest,
        principal: roundToCents(balance + principalPaid),
        balance: 0,
      });
    } else {
      schedule.push({
        month,
        interest,
        principal: principalPaid,
        balance,
      });
    }
  }

  return schedule;
}

/**
 * Calculate approximate APR using Newton-Raphson iteration on IRR.
 *
 * APR accounts for fees and costs by finding the rate that makes
 * the present value of payments equal to the net loan amount.
 *
 * Cash flows:
 * - t=0: +(loanAmount - fees)
 * - t=1 to n: -payment each month
 *
 * We find the monthly rate r such that:
 * (loanAmount - fees) = payment * [(1 - (1+r)^(-n)) / r]
 *
 * @param noteRate - The note (nominal) interest rate as decimal
 * @param fees - Total fees/costs paid upfront
 * @param termMonths - Total number of months
 * @param loanAmount - The loan principal
 * @returns Approximate APR as decimal, or the note rate if calculation fails
 */
export function approximateAPR(
  noteRate: number,
  fees: number,
  termMonths: number,
  loanAmount: number
): number {
  if (loanAmount <= 0 || termMonths <= 0) return noteRate;
  if (fees <= 0) return noteRate;

  const payment = monthlyPayment(loanAmount, noteRate, termMonths);
  const netLoan = loanAmount - fees;

  if (netLoan <= 0) return noteRate;

  // Newton-Raphson to find monthly rate
  // PV = pmt * [(1 - (1+r)^-n) / r] = netLoan
  // We want to find r such that f(r) = PV(r) - netLoan = 0

  let monthlyRate = noteRate / 12; // Initial guess
  const tolerance = 1e-10;
  const maxIterations = 100;

  for (let i = 0; i < maxIterations; i++) {
    if (monthlyRate <= 0) {
      monthlyRate = 0.001; // Reset if it goes negative
    }

    const factor = Math.pow(1 + monthlyRate, termMonths);
    const pvFactor = (factor - 1) / (monthlyRate * factor);
    const pv = payment * pvFactor;

    const f = pv - netLoan;

    if (Math.abs(f) < tolerance) {
      break;
    }

    // Derivative of PV with respect to r
    // d(pvFactor)/dr is complex, use numerical derivative
    const delta = monthlyRate * 0.0001;
    const factorPlus = Math.pow(1 + monthlyRate + delta, termMonths);
    const pvFactorPlus = (factorPlus - 1) / ((monthlyRate + delta) * factorPlus);
    const pvPlus = payment * pvFactorPlus;
    const fPrime = (pvPlus - pv) / delta;

    if (Math.abs(fPrime) < tolerance) break;

    monthlyRate = monthlyRate - f / fPrime;
  }

  // Convert monthly rate to annual
  const annualRate = monthlyRate * 12;

  // APR should be higher than note rate when there are fees
  // and should be reasonable (within 0.5% of note rate for typical scenarios)
  if (annualRate > 0 && annualRate < 0.5) {
    return roundTo(annualRate, 6);
  }

  return noteRate;
}

/**
 * Calculate total monthly PITI (Principal, Interest, Taxes, Insurance).
 *
 * @param input - Components of PITI
 * @returns Total monthly PITI rounded to cents
 */
export function piti(input: PITIInput): number {
  const { pAndI, monthlyTax, monthlyInsurance, hoaMonthly = 0 } = input;
  return roundToCents(pAndI + monthlyTax + monthlyInsurance + hoaMonthly);
}

/**
 * Calculate Loan-to-Value ratio.
 *
 * @param loanAmount - The loan amount
 * @param propertyValue - The property value (sales price or appraised value)
 * @returns LTV as a decimal (e.g., 0.80 for 80% LTV)
 */
export function ltv(loanAmount: number, propertyValue: number): number {
  if (propertyValue <= 0) return 0;
  return roundTo(loanAmount / propertyValue, 4);
}

/**
 * Calculate the cost of discount points.
 *
 * @param loanAmount - The loan amount
 * @param pointsPct - Points as a decimal (e.g., 0.01 for 1 point)
 * @returns Points cost in dollars
 */
export function pointsCost(loanAmount: number, pointsPct: number): number {
  if (loanAmount <= 0 || pointsPct <= 0) return 0;
  return roundToCents(loanAmount * pointsPct);
}

/**
 * Calculate loan amount from sales price and down payment.
 *
 * @param salesPrice - The property sales price
 * @param downPayment - The down payment amount
 * @returns Loan amount
 */
export function calculateLoanAmount(
  salesPrice: number,
  downPayment: number
): number {
  if (salesPrice <= 0) return 0;
  return roundToCents(Math.max(0, salesPrice - downPayment));
}

/**
 * Calculate down payment percentage.
 *
 * @param downPayment - The down payment amount
 * @param salesPrice - The property sales price
 * @returns Down payment as decimal (e.g., 0.20 for 20%)
 */
export function downPaymentPct(
  downPayment: number,
  salesPrice: number
): number {
  if (salesPrice <= 0) return 0;
  return roundTo(downPayment / salesPrice, 4);
}
