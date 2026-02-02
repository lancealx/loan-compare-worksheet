/**
 * Centralized validation and warning system.
 *
 * Composes Zod schema validation with domain-specific warnings
 * (seller concessions, override inconsistencies, etc.) to produce
 * a deterministic, ordered result object.
 */

import { ZodError, ZodIssue } from 'zod';
import type { Quote } from '../domain/types';
import { quoteSchema } from '../domain/schemas';
import { validateSellerPays, type PropertyType } from '../rules/sellerConcessions';
import { calculateLoanAmount } from '../finance/core';

// ============================================================================
// Types
// ============================================================================

/**
 * Warning codes for deterministic ordering.
 * Codes are sorted alphabetically for stable output.
 */
export enum WarningCode {
  APR_MISSING = 'APR_MISSING',
  APR_BELOW_RATE = 'APR_BELOW_RATE',
  LOAN_AMOUNT_MISMATCH = 'LOAN_AMOUNT_MISMATCH',
  SELLER_CONCESSIONS_EXCEEDED = 'SELLER_CONCESSIONS_EXCEEDED',
}

/**
 * A validation issue from schema parsing.
 */
export interface ValidationIssue {
  /** Path to the field (e.g., "salesPrice", "fees.0.amount") */
  path: string;
  /** Machine-readable error code */
  code: string;
  /** Human-readable error message */
  message: string;
}

/**
 * A domain warning (advisory, not blocking).
 */
export interface ValidationWarning {
  /** Machine-readable warning code for sorting and identification */
  code: WarningCode;
  /** Human-readable warning message */
  message: string;
}

/**
 * Result of validating a quote.
 */
export interface ValidationResult {
  /** Schema validation issues (errors that prevent saving) */
  issues: ValidationIssue[];
  /** Domain warnings (advisory messages) */
  warnings: ValidationWarning[];
  /** Whether the quote passes schema validation */
  isValid: boolean;
}

// ============================================================================
// Schema Validation
// ============================================================================

/**
 * Convert a Zod issue to a ValidationIssue.
 */
function zodIssueToValidationIssue(issue: ZodIssue): ValidationIssue {
  return {
    path: issue.path.join('.'),
    code: issue.code,
    message: issue.message,
  };
}

/**
 * Parse a quote with the Zod schema.
 *
 * @param quote - The quote to validate
 * @returns Array of validation issues (empty if valid)
 */
function parseQuoteSchema(quote: unknown): ValidationIssue[] {
  try {
    quoteSchema.parse(quote);
    return [];
  } catch (error) {
    if (error instanceof ZodError) {
      return error.issues.map(zodIssueToValidationIssue);
    }
    // Unexpected error - wrap it
    return [
      {
        path: '',
        code: 'UNKNOWN_ERROR',
        message: error instanceof Error ? error.message : 'Unknown validation error',
      },
    ];
  }
}

// ============================================================================
// Domain Warnings
// ============================================================================

/**
 * Check if APR is present when rate is set.
 *
 * @param quote - The quote to check
 * @returns Warning if APR is missing or unusual
 */
function checkAprWarnings(quote: Quote): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];

  // Check if APR is effectively zero when rate is non-zero
  if (quote.rate > 0 && quote.apr === 0) {
    warnings.push({
      code: WarningCode.APR_MISSING,
      message: 'APR is not set. APR should be calculated to include all finance charges.',
    });
  }

  // Check if APR is below rate (unusual, typically APR >= rate)
  if (quote.rate > 0 && quote.apr > 0 && quote.apr < quote.rate) {
    warnings.push({
      code: WarningCode.APR_BELOW_RATE,
      message: `APR (${(quote.apr * 100).toFixed(3)}%) is lower than the note rate (${(quote.rate * 100).toFixed(3)}%). APR typically equals or exceeds the note rate.`,
    });
  }

  return warnings;
}

/**
 * Check for loan amount override inconsistencies.
 *
 * When overrideLoanAmount is false for a purchase, the loan amount
 * should equal salesPrice - downPayment.
 *
 * @param quote - The quote to check
 * @returns Warning if there's a mismatch
 */
function checkLoanAmountOverride(quote: Quote): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];

  if (quote.transactionType === 'purchase' && !quote.overrideLoanAmount) {
    const expectedLoanAmount = calculateLoanAmount(
      quote.salesPrice ?? 0,
      quote.downPayment ?? 0
    );

    // Allow small floating point differences (1 cent)
    if (Math.abs(quote.loanAmount - expectedLoanAmount) > 0.01) {
      warnings.push({
        code: WarningCode.LOAN_AMOUNT_MISMATCH,
        message: `Loan amount ($${quote.loanAmount.toLocaleString()}) does not match sales price minus down payment ($${expectedLoanAmount.toLocaleString()}). Enable "Override Loan Amount" to use a custom value.`,
      });
    }
  }

  return warnings;
}

/**
 * Check seller concessions against program limits.
 *
 * @param quote - The quote to check
 * @param propertyType - Property type for conventional loans
 * @returns Warning if concessions exceed limits
 */
function checkSellerConcessions(
  quote: Quote,
  propertyType: PropertyType = 'primaryResidence'
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];

  // Only check if seller concessions are requested
  if (!quote.sellerConcessions || quote.sellerConcessions.requested <= 0) {
    return warnings;
  }

  // Need sales price and loan amount for LTV calculation
  if (!quote.salesPrice || quote.salesPrice <= 0) {
    return warnings;
  }

  const validation = validateSellerPays(quote, propertyType);

  if (validation.exceeds) {
    // Combine all messages from the seller concessions validation
    const message = validation.messages.join(' ');
    warnings.push({
      code: WarningCode.SELLER_CONCESSIONS_EXCEEDED,
      message,
    });
  }

  return warnings;
}

// ============================================================================
// Main Validation Function
// ============================================================================

/**
 * Options for quote validation.
 */
export interface ValidateQuoteOptions {
  /** Property type for seller concession limits (conventional loans) */
  propertyType?: PropertyType;
}

/**
 * Validate a quote, combining schema validation with domain warnings.
 *
 * Returns a deterministic result with sorted warnings for stable output.
 *
 * @param quote - The quote to validate
 * @param options - Validation options
 * @returns Validation result with issues, warnings, and validity status
 */
export function validateQuote(
  quote: unknown,
  options: ValidateQuoteOptions = {}
): ValidationResult {
  const { propertyType = 'primaryResidence' } = options;

  // First, run schema validation
  const issues = parseQuoteSchema(quote);
  const isValid = issues.length === 0;

  // Collect domain warnings (only if quote is structurally valid enough)
  let warnings: ValidationWarning[] = [];

  // Type guard: if quote has the basic shape, we can check domain rules
  if (isQuoteLike(quote)) {
    warnings = [
      ...checkAprWarnings(quote),
      ...checkLoanAmountOverride(quote),
      ...checkSellerConcessions(quote, propertyType),
    ];

    // Sort warnings by code for deterministic ordering
    warnings.sort((a, b) => a.code.localeCompare(b.code));
  }

  return {
    issues,
    warnings,
    isValid,
  };
}

/**
 * Type guard to check if a value has the shape of a Quote.
 * Used to determine if domain warnings can be checked.
 */
function isQuoteLike(value: unknown): value is Quote {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;

  return (
    typeof obj.rate === 'number' &&
    typeof obj.apr === 'number' &&
    typeof obj.loanAmount === 'number' &&
    typeof obj.transactionType === 'string'
  );
}

// ============================================================================
// React Hook
// ============================================================================

/**
 * React hook return type for validation state.
 */
export interface UseValidationResult {
  /** Schema validation issues */
  issues: ValidationIssue[];
  /** Domain warnings */
  warnings: ValidationWarning[];
  /** Whether the quote passes schema validation */
  isValid: boolean;
  /** Whether there are any warnings */
  hasWarnings: boolean;
  /** Get issues for a specific field path */
  getIssuesForPath: (path: string) => ValidationIssue[];
  /** Check if a specific field has issues */
  hasIssuesForPath: (path: string) => boolean;
}

/**
 * React hook for quote validation.
 *
 * Provides reactive validation state and helper methods for form integration.
 * Note: This is a pure function that can be used in React with useMemo.
 *
 * @param quote - The quote to validate
 * @param options - Validation options
 * @returns Validation state and helpers
 *
 * @example
 * ```tsx
 * function QuoteForm({ quote }: { quote: Quote }) {
 *   const validation = useMemo(
 *     () => useValidation(quote),
 *     [quote]
 *   );
 *
 *   return (
 *     <form>
 *       <input name="rate" />
 *       {validation.hasIssuesForPath('rate') && (
 *         <span className="error">
 *           {validation.getIssuesForPath('rate')[0].message}
 *         </span>
 *       )}
 *     </form>
 *   );
 * }
 * ```
 */
export function useValidation(
  quote: unknown,
  options: ValidateQuoteOptions = {}
): UseValidationResult {
  const result = validateQuote(quote, options);

  const getIssuesForPath = (path: string): ValidationIssue[] => {
    return result.issues.filter((issue) => issue.path === path);
  };

  const hasIssuesForPath = (path: string): boolean => {
    return result.issues.some((issue) => issue.path === path);
  };

  return {
    issues: result.issues,
    warnings: result.warnings,
    isValid: result.isValid,
    hasWarnings: result.warnings.length > 0,
    getIssuesForPath,
    hasIssuesForPath,
  };
}
