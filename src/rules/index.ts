/**
 * Rules module for mortgage business logic validation.
 */

export {
  // Types
  type PropertyType,
  type SellerConcessionInput,
  type SellerConcessionMax,
  type SellerConcessionValidation,
  // Core functions
  computeMaxSellerConcessions,
  computeMax,
  validateSellerPays,
  // Utilities
  isVaProgram,
  isFhaProgram,
  isUsdaProgram,
  isConventionalProgram,
  formatCurrency,
  getAllowedPct,
} from './sellerConcessions';
