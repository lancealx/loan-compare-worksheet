/**
 * Finance module exports.
 * Provides mortgage calculation utilities.
 */

export {
  // Types
  type AmortRow,
  type PITIInput,
  // Number helpers
  toCents,
  fromCents,
  roundTo,
  roundToCents,
  // Core calculations
  monthlyPayment,
  amortizationSchedule,
  approximateAPR,
  piti,
  ltv,
  pointsCost,
  calculateLoanAmount,
  downPaymentPct,
} from './core';
