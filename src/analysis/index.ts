/**
 * Analysis module exports.
 * Provides comparison and break-even analysis utilities.
 */

export {
  // Types
  type Winner,
  type ComparisonBadge,
  type PITIResult,
  type BreakEvenResult,
  type ComparisonAnalysis,
  // Calculation functions
  calculatePITI,
  calculateQuoteCashToClose,
  // Comparison functions
  compareBetterPayment,
  compareBetterCashToClose,
  calculateBreakEven,
  // Explanation generation
  generateExplanation,
  // Main comparison function
  compareQuotes,
} from './compare';
