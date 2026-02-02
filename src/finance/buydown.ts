/**
 * Temporary buydown schedule engine.
 *
 * Buydowns reduce the effective interest rate for the initial years of a loan.
 * The borrower (or seller) pays an upfront subsidy to "buy down" the rate.
 *
 * Supported buydown types:
 * - 1-0: Year 1 at base rate - 1%
 * - 1-1: Years 1-2 at base rate - 1%
 * - 2-1: Year 1 at base rate - 2%, Year 2 at base rate - 1%
 * - 3-2-1: Year 1 at -3%, Year 2 at -2%, Year 3 at -1%
 *
 * Note: For MVP, the total subsidy calculation assumes fixed principal for
 * payment calculations (does not recompute based on amortizing balance).
 * This provides a good approximation for illustration purposes.
 */

import type { BuydownType } from '../domain/types';
import { monthlyPayment, roundToCents, roundTo } from './core';

/**
 * A phase in the buydown schedule representing a period with a specific rate.
 */
export interface BuydownPhase {
  /** Starting month (1-indexed) */
  startMonth: number;
  /** Ending month (1-indexed, inclusive) */
  endMonth: number;
  /** Effective interest rate during this phase (as decimal) */
  effectiveRate: number;
  /** Monthly P&I payment during this phase */
  payment: number;
}

/**
 * Complete buydown schedule result.
 */
export interface BuydownSchedule {
  /** Array of phases showing rate/payment progression */
  phases: BuydownPhase[];
  /** Total subsidy cost (difference between base payments and reduced payments) */
  totalSubsidy: number;
}

/**
 * Input parameters for computing a buydown schedule.
 */
export interface BuydownInput {
  /** Base (note) interest rate as decimal (e.g., 0.065 for 6.5%) */
  baseRate: number;
  /** Type of buydown */
  buydownType: BuydownType;
  /** Total term in months */
  termMonths: number;
  /** Loan principal amount */
  principal: number;
}

/**
 * Rate offset configuration for each buydown type.
 * Each entry is [year, rate_offset] where offset is subtracted from base rate.
 */
const BUYDOWN_OFFSETS: Record<Exclude<BuydownType, 'none'>, number[]> = {
  '1-0': [0.01],
  '1-1': [0.01, 0.01],
  '2-1': [0.02, 0.01],
  '3-2-1': [0.03, 0.02, 0.01],
};

/**
 * Compute the buydown schedule with phases and total subsidy.
 *
 * @param input - Buydown calculation parameters
 * @returns Schedule with phases and total subsidy cost
 */
export function computeBuydownSchedule(input: BuydownInput): BuydownSchedule {
  const { baseRate, buydownType, termMonths, principal } = input;

  // No buydown - single phase at base rate
  if (buydownType === 'none') {
    const basePayment = monthlyPayment(principal, baseRate, termMonths);
    return {
      phases: [
        {
          startMonth: 1,
          endMonth: termMonths,
          effectiveRate: baseRate,
          payment: basePayment,
        },
      ],
      totalSubsidy: 0,
    };
  }

  const offsets = BUYDOWN_OFFSETS[buydownType];
  const phases: BuydownPhase[] = [];
  const basePayment = monthlyPayment(principal, baseRate, termMonths);
  let totalSubsidy = 0;
  let currentMonth = 1;

  // Create phases for each buydown year
  for (let year = 0; year < offsets.length; year++) {
    const offset = offsets[year];
    const effectiveRate = Math.max(0, baseRate - offset);
    const startMonth = year * 12 + 1;
    const endMonth = Math.min((year + 1) * 12, termMonths);

    if (startMonth > termMonths) break;

    const phasePayment = monthlyPayment(principal, effectiveRate, termMonths);
    const monthsInPhase = endMonth - startMonth + 1;

    // Subsidy is the difference between what would be paid at base rate
    // and what is actually paid at the reduced rate
    const phaseSubsidy = roundToCents(
      (basePayment - phasePayment) * monthsInPhase
    );
    totalSubsidy += phaseSubsidy;

    phases.push({
      startMonth,
      endMonth,
      effectiveRate: roundTo(effectiveRate, 6),
      payment: phasePayment,
    });

    currentMonth = endMonth + 1;
  }

  // Add remaining phase at base rate (if term extends beyond buydown period)
  const buydownMonths = offsets.length * 12;
  if (currentMonth <= termMonths) {
    phases.push({
      startMonth: currentMonth,
      endMonth: termMonths,
      effectiveRate: baseRate,
      payment: basePayment,
    });
  }

  return {
    phases,
    totalSubsidy: roundToCents(totalSubsidy),
  };
}

/**
 * Create a function that returns the effective monthly payment for any given month.
 *
 * Useful for visualization where you need to look up payment by month.
 *
 * @param input - Buydown calculation parameters
 * @returns Function that takes a month (1-indexed) and returns the payment
 */
export function effectiveMonthlyPaymentByMonth(
  input: BuydownInput
): (month: number) => number {
  const schedule = computeBuydownSchedule(input);

  return (month: number): number => {
    if (month < 1 || month > input.termMonths) {
      return 0;
    }

    const phase = schedule.phases.find(
      (p) => month >= p.startMonth && month <= p.endMonth
    );

    return phase ? phase.payment : 0;
  };
}

/**
 * Get the effective rate for a specific month.
 *
 * @param input - Buydown calculation parameters
 * @param month - Month number (1-indexed)
 * @returns Effective interest rate for that month
 */
export function effectiveRateByMonth(
  input: BuydownInput,
  month: number
): number {
  const schedule = computeBuydownSchedule(input);

  if (month < 1 || month > input.termMonths) {
    return input.baseRate;
  }

  const phase = schedule.phases.find(
    (p) => month >= p.startMonth && month <= p.endMonth
  );

  return phase ? phase.effectiveRate : input.baseRate;
}

/**
 * Get all unique rate phases for display purposes.
 * Returns a simplified view showing just the year ranges and rates.
 *
 * @param input - Buydown calculation parameters
 * @returns Array of { years: string, rate: number, payment: number }
 */
export function getBuydownDisplayPhases(
  input: BuydownInput
): Array<{ years: string; rate: number; payment: number }> {
  const schedule = computeBuydownSchedule(input);

  return schedule.phases.map((phase) => {
    const startYear = Math.ceil(phase.startMonth / 12);
    const endYear = Math.ceil(phase.endMonth / 12);

    let years: string;
    if (startYear === endYear) {
      years = `Year ${startYear}`;
    } else if (phase.endMonth === input.termMonths) {
      years = `Years ${startYear}+`;
    } else {
      years = `Years ${startYear}-${endYear}`;
    }

    return {
      years,
      rate: phase.effectiveRate,
      payment: phase.payment,
    };
  });
}
