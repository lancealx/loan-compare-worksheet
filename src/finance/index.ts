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

export {
  // Buydown types
  type BuydownPhase,
  type BuydownSchedule,
  type BuydownInput,
  // Buydown functions
  computeBuydownSchedule,
  effectiveMonthlyPaymentByMonth,
  effectiveRateByMonth,
  getBuydownDisplayPhases,
} from './buydown';

export {
  // Fee types
  type FeeTotalsByCategory,
  type FeeBreakdown,
  type CashToCloseInput,
  type CashToCloseResult,
  // Category utilities
  groupFeesByCategory,
  sumFeesByCategory,
  calculateCategoryTotals,
  sumAllFees,
  // Fee breakdown
  calculateFeeBreakdown,
  // Loan amount
  getEffectiveLoanAmount,
  // Cash-to-close calculations
  calculatePurchaseCashToClose,
  calculateRefinanceCashToClose,
  calculateCashToClose,
  // Utilities
  isRefinance,
  isPurchase,
  effectiveSellerConcessions,
} from './fees';
