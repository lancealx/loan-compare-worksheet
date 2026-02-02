/**
 * Tests for the validation and warning system.
 */

import { describe, it, expect } from 'vitest';
import {
  validateQuote,
  useValidation,
  WarningCode,
} from '../index';
import { createQuoteA, createQuoteB } from '../../domain/factories';
import type { Quote } from '../../domain/types';

// ============================================================================
// Test Utilities
// ============================================================================

/**
 * Create a valid purchase quote for testing.
 */
function createValidPurchaseQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    ...createQuoteA(),
    transactionType: 'purchase',
    program: 'conventional',
    salesPrice: 500000,
    downPayment: 100000,
    loanAmount: 400000,
    rate: 0.065,
    apr: 0.0675,
    ...overrides,
  };
}

/**
 * Create a valid refinance quote for testing.
 */
function createValidRefiQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    ...createQuoteA(),
    transactionType: 'refinance',
    program: 'conventional',
    loanAmount: 400000,
    rate: 0.065,
    apr: 0.0675,
    salesPrice: undefined,
    downPayment: undefined,
    ...overrides,
  };
}

// ============================================================================
// Schema Validation Tests
// ============================================================================

describe('validateQuote - Schema Validation', () => {
  describe('valid quotes', () => {
    it('should pass validation for a valid purchase quote', () => {
      const quote = createValidPurchaseQuote();
      const result = validateQuote(quote);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should pass validation for a valid refinance quote', () => {
      const quote = createValidRefiQuote();
      const result = validateQuote(quote);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should pass validation for a valid Quote B', () => {
      const quote = createQuoteB();
      const result = validateQuote(quote);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });
  });

  describe('invalid quotes - missing required fields', () => {
    it('should fail when id is missing', () => {
      const quote = createValidPurchaseQuote();
      const invalid = { ...quote, id: '' };
      const result = validateQuote(invalid);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'id')).toBe(true);
    });

    it('should fail when salesPrice is missing for purchase', () => {
      const quote = createValidPurchaseQuote();
      const invalid = { ...quote, salesPrice: undefined };
      const result = validateQuote(invalid);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'salesPrice')).toBe(true);
    });

    it('should fail when transactionType is invalid', () => {
      const quote = createValidPurchaseQuote();
      const invalid = { ...quote, transactionType: 'invalid' };
      const result = validateQuote(invalid);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'transactionType')).toBe(true);
    });
  });

  describe('invalid quotes - value bounds', () => {
    it('should fail when rate exceeds 25%', () => {
      const quote = createValidPurchaseQuote({ rate: 0.30 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'rate')).toBe(true);
    });

    it('should fail when APR exceeds 30%', () => {
      const quote = createValidPurchaseQuote({ apr: 0.35 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'apr')).toBe(true);
    });

    it('should fail when rate is negative', () => {
      const quote = createValidPurchaseQuote({ rate: -0.01 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'rate')).toBe(true);
    });

    it('should fail for invalid term years', () => {
      const quote = createValidPurchaseQuote();
      const invalid = { ...quote, termYears: 17 };
      const result = validateQuote(invalid);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'termYears')).toBe(true);
    });
  });

  describe('invalid quotes - conditional validation', () => {
    it('should fail when downPayment is present for refinance', () => {
      const quote = createValidRefiQuote({ downPayment: 50000 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'downPayment')).toBe(true);
    });

    it('should fail when debtPayoff is present for purchase', () => {
      const quote = createValidPurchaseQuote({ debtPayoff: 10000 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((i) => i.path === 'debtPayoff')).toBe(true);
    });
  });

  describe('null and invalid inputs', () => {
    it('should handle null input', () => {
      const result = validateQuote(null);
      expect(result.isValid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('should handle undefined input', () => {
      const result = validateQuote(undefined);
      expect(result.isValid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('should handle non-object input', () => {
      const result = validateQuote('not a quote');
      expect(result.isValid).toBe(false);
    });

    it('should handle empty object', () => {
      const result = validateQuote({});
      expect(result.isValid).toBe(false);
    });
  });
});

// ============================================================================
// Domain Warning Tests
// ============================================================================

describe('validateQuote - Domain Warnings', () => {
  describe('APR warnings', () => {
    it('should warn when APR is 0 but rate is set', () => {
      const quote = createValidPurchaseQuote({ rate: 0.065, apr: 0 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(true);
      expect(result.warnings.some((w) => w.code === WarningCode.APR_MISSING)).toBe(true);
    });

    it('should warn when APR is below rate', () => {
      const quote = createValidPurchaseQuote({ rate: 0.065, apr: 0.06 });
      const result = validateQuote(quote);

      expect(result.isValid).toBe(true);
      expect(result.warnings.some((w) => w.code === WarningCode.APR_BELOW_RATE)).toBe(true);
    });

    it('should not warn when APR equals rate', () => {
      const quote = createValidPurchaseQuote({ rate: 0.065, apr: 0.065 });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.APR_BELOW_RATE)).toBe(false);
    });

    it('should not warn when APR is above rate (normal case)', () => {
      const quote = createValidPurchaseQuote({ rate: 0.065, apr: 0.0675 });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.APR_BELOW_RATE)).toBe(false);
      expect(result.warnings.some((w) => w.code === WarningCode.APR_MISSING)).toBe(false);
    });

    it('should not warn for zero rate loans', () => {
      const quote = createValidPurchaseQuote({ rate: 0, apr: 0 });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.APR_MISSING)).toBe(false);
    });
  });

  describe('loan amount mismatch warnings', () => {
    it('should warn when loan amount does not match calculation for purchase', () => {
      const quote = createValidPurchaseQuote({
        salesPrice: 500000,
        downPayment: 100000,
        loanAmount: 350000, // Should be 400000
        overrideLoanAmount: false,
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.LOAN_AMOUNT_MISMATCH)).toBe(
        true
      );
    });

    it('should not warn when loan amount matches for purchase', () => {
      const quote = createValidPurchaseQuote({
        salesPrice: 500000,
        downPayment: 100000,
        loanAmount: 400000,
        overrideLoanAmount: false,
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.LOAN_AMOUNT_MISMATCH)).toBe(
        false
      );
    });

    it('should not warn when override is enabled', () => {
      const quote = createValidPurchaseQuote({
        salesPrice: 500000,
        downPayment: 100000,
        loanAmount: 350000, // Deliberately different
        overrideLoanAmount: true,
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.LOAN_AMOUNT_MISMATCH)).toBe(
        false
      );
    });

    it('should not warn for refinance transactions', () => {
      const quote = createValidRefiQuote({
        loanAmount: 400000,
        overrideLoanAmount: false,
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.LOAN_AMOUNT_MISMATCH)).toBe(
        false
      );
    });
  });

  describe('seller concessions warnings', () => {
    it('should warn when seller concessions exceed conventional limits (high LTV)', () => {
      const quote = createValidPurchaseQuote({
        program: 'conventional',
        salesPrice: 500000,
        downPayment: 25000, // 5% down = 95% LTV -> 3% max
        loanAmount: 475000,
        sellerConcessions: { requested: 20000 }, // 4%, exceeds 3%
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
        true
      );
    });

    it('should not warn when seller concessions are within limits', () => {
      const quote = createValidPurchaseQuote({
        program: 'conventional',
        salesPrice: 500000,
        downPayment: 100000, // 20% down = 80% LTV -> 6% max
        loanAmount: 400000,
        sellerConcessions: { requested: 15000 }, // 3%, within 6% limit
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
        false
      );
    });

    it('should warn for FHA when exceeding 6% limit', () => {
      const quote = createValidPurchaseQuote({
        program: 'fha',
        salesPrice: 400000,
        downPayment: 14000, // 3.5% FHA min down
        loanAmount: 386000,
        sellerConcessions: { requested: 30000 }, // 7.5%, exceeds 6%
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
        true
      );
    });

    it('should warn for VA when exceeding 4% limit', () => {
      const quote = createValidPurchaseQuote({
        program: 'va',
        salesPrice: 400000,
        downPayment: 0, // VA allows 0% down
        loanAmount: 400000,
        sellerConcessions: { requested: 20000 }, // 5%, exceeds 4%
      });
      const result = validateQuote(quote);

      const warning = result.warnings.find(
        (w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED
      );
      expect(warning).toBeDefined();
      // VA warnings should mention special handling
      expect(warning?.message).toContain('VA');
    });

    it('should not warn when no seller concessions requested', () => {
      const quote = createValidPurchaseQuote({
        sellerConcessions: undefined,
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
        false
      );
    });

    it('should not warn when seller concessions are zero', () => {
      const quote = createValidPurchaseQuote({
        sellerConcessions: { requested: 0 },
      });
      const result = validateQuote(quote);

      expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
        false
      );
    });

    it('should handle missing sales price gracefully', () => {
      const quote = createValidRefiQuote({
        sellerConcessions: { requested: 10000 },
      });
      const result = validateQuote(quote);

      // Should not throw, and shouldn't produce a seller concession warning without sales price
      expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
        false
      );
    });
  });
});

// ============================================================================
// Deterministic Ordering Tests
// ============================================================================

describe('validateQuote - Deterministic Ordering', () => {
  it('should produce warnings in the same order for the same input', () => {
    const quote = createValidPurchaseQuote({
      rate: 0.065,
      apr: 0.06, // APR_BELOW_RATE
      salesPrice: 500000,
      downPayment: 25000,
      loanAmount: 300000, // LOAN_AMOUNT_MISMATCH (should be 475000)
      overrideLoanAmount: false,
    });

    const result1 = validateQuote(quote);
    const result2 = validateQuote(quote);

    expect(result1.warnings).toEqual(result2.warnings);
  });

  it('should sort warnings alphabetically by code', () => {
    const quote = createValidPurchaseQuote({
      rate: 0.065,
      apr: 0, // APR_MISSING
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 300000, // LOAN_AMOUNT_MISMATCH
      overrideLoanAmount: false,
    });

    const result = validateQuote(quote);

    // Verify warnings are sorted by code
    const codes = result.warnings.map((w) => w.code);
    const sortedCodes = [...codes].sort();
    expect(codes).toEqual(sortedCodes);
  });

  it('should have stable warning messages', () => {
    const quote = createValidPurchaseQuote({
      program: 'conventional',
      salesPrice: 500000,
      downPayment: 25000,
      loanAmount: 475000,
      sellerConcessions: { requested: 20000 },
    });

    const result1 = validateQuote(quote);
    const result2 = validateQuote(quote);

    // Messages should be exactly the same
    result1.warnings.forEach((w, i) => {
      expect(w.message).toBe(result2.warnings[i].message);
    });
  });
});

// ============================================================================
// Real-World Scenarios
// ============================================================================

describe('validateQuote - Real-World Scenarios', () => {
  it('should validate a typical first-time homebuyer FHA purchase', () => {
    const quote = createValidPurchaseQuote({
      program: 'fha',
      salesPrice: 350000,
      downPayment: 12250, // 3.5% FHA minimum
      loanAmount: 337750,
      rate: 0.0625,
      apr: 0.0655,
      sellerConcessions: { requested: 15000 }, // ~4.3%, within 6% FHA limit
    });

    const result = validateQuote(quote);

    expect(result.isValid).toBe(true);
    expect(result.warnings).toHaveLength(0);
  });

  it('should validate a VA purchase with 0% down', () => {
    const quote = createValidPurchaseQuote({
      program: 'va',
      salesPrice: 400000,
      downPayment: 0,
      loanAmount: 400000,
      rate: 0.055,
      apr: 0.0575,
      sellerConcessions: { requested: 10000 }, // 2.5%, within 4% VA limit
    });

    const result = validateQuote(quote);

    expect(result.isValid).toBe(true);
    expect(result.warnings).toHaveLength(0);
  });

  it('should validate a conventional refi with cash-out', () => {
    const quote = createValidRefiQuote({
      transactionType: 'cashOutRefi',
      program: 'conventional',
      loanAmount: 350000,
      rate: 0.0675,
      apr: 0.0695,
      debtPayoff: 15000,
    });

    const result = validateQuote(quote);

    expect(result.isValid).toBe(true);
    expect(result.warnings).toHaveLength(0);
  });

  it('should catch common LO mistakes - forgetting to set APR', () => {
    const quote = createValidPurchaseQuote({
      rate: 0.065,
      apr: 0, // Common mistake
    });

    const result = validateQuote(quote);

    expect(result.isValid).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.code === WarningCode.APR_MISSING)).toBe(true);
  });

  it('should catch seller trying to pay too much on investment property', () => {
    const quote = createValidPurchaseQuote({
      program: 'conventional',
      salesPrice: 300000,
      downPayment: 75000, // 25% down
      loanAmount: 225000,
      sellerConcessions: { requested: 10000 }, // ~3.3%, exceeds 2% investment limit
    });

    const result = validateQuote(quote, { propertyType: 'investment' });

    expect(result.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)).toBe(
      true
    );
  });
});

// ============================================================================
// useValidation Hook Tests
// ============================================================================

describe('useValidation', () => {
  it('should return validation result with helper methods', () => {
    const quote = createValidPurchaseQuote();
    const result = useValidation(quote);

    expect(result.isValid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.hasWarnings).toBe(false);
    expect(typeof result.getIssuesForPath).toBe('function');
    expect(typeof result.hasIssuesForPath).toBe('function');
  });

  it('should correctly filter issues by path', () => {
    const quote = createValidPurchaseQuote({ rate: 0.50 }); // Invalid rate
    const result = useValidation(quote);

    expect(result.hasIssuesForPath('rate')).toBe(true);
    expect(result.getIssuesForPath('rate').length).toBeGreaterThan(0);
    expect(result.hasIssuesForPath('apr')).toBe(false);
    expect(result.getIssuesForPath('apr')).toEqual([]);
  });

  it('should pass property type option through', () => {
    const quote = createValidPurchaseQuote({
      program: 'conventional',
      salesPrice: 300000,
      downPayment: 75000,
      loanAmount: 225000,
      sellerConcessions: { requested: 10000 }, // 3.3%
    });

    // Primary residence: 6% limit at 75% LTV
    const primaryResult = useValidation(quote, { propertyType: 'primaryResidence' });
    expect(
      primaryResult.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)
    ).toBe(false);

    // Investment: 2% limit
    const investmentResult = useValidation(quote, { propertyType: 'investment' });
    expect(
      investmentResult.warnings.some((w) => w.code === WarningCode.SELLER_CONCESSIONS_EXCEEDED)
    ).toBe(true);
  });

  it('should set hasWarnings flag correctly', () => {
    const validQuote = createValidPurchaseQuote();
    expect(useValidation(validQuote).hasWarnings).toBe(false);

    const quoteWithWarning = createValidPurchaseQuote({ rate: 0.065, apr: 0 });
    expect(useValidation(quoteWithWarning).hasWarnings).toBe(true);
  });
});

// ============================================================================
// Edge Cases
// ============================================================================

describe('validateQuote - Edge Cases', () => {
  it('should handle zero dollar amounts', () => {
    const quote = createValidPurchaseQuote({
      salesPrice: 500000,
      downPayment: 0,
      loanAmount: 500000,
      rate: 0.065,
      apr: 0.0675,
    });

    const result = validateQuote(quote);
    expect(result.isValid).toBe(true);
  });

  it('should handle very small loan amounts', () => {
    const quote = createValidPurchaseQuote({
      salesPrice: 10000,
      downPayment: 2000,
      loanAmount: 8000,
    });

    const result = validateQuote(quote);
    expect(result.isValid).toBe(true);
  });

  it('should handle special loan programs', () => {
    const quote = createValidPurchaseQuote({
      program: { kind: 'special', code: 'JUMBO-ARM' },
    });

    const result = validateQuote(quote);
    expect(result.isValid).toBe(true);
  });

  it('should handle all buydown types', () => {
    const buydownTypes = ['none', '1-0', '1-1', '2-1', '3-2-1'] as const;

    for (const buydown of buydownTypes) {
      const quote = createValidPurchaseQuote({ buydown });
      const result = validateQuote(quote);
      expect(result.isValid).toBe(true);
    }
  });

  it('should handle quotes with many fee lines', () => {
    const fees = Array.from({ length: 50 }, (_, i) => ({
      id: `fee-${i}`,
      label: `Fee ${i}`,
      amount: 100 + i,
      category: 'closingCosts' as const,
    }));

    const quote = createValidPurchaseQuote({ fees });
    const result = validateQuote(quote);
    expect(result.isValid).toBe(true);
  });

  it('should tolerate sub-cent difference in loan amount calculation', () => {
    const quote = createValidPurchaseQuote({
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 400000.005, // Half-cent difference - should be tolerated
      overrideLoanAmount: false,
    });

    const result = validateQuote(quote);
    expect(result.warnings.some((w) => w.code === WarningCode.LOAN_AMOUNT_MISMATCH)).toBe(false);
  });
});
