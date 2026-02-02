import { describe, it, expect } from 'vitest';
import {
  computeMaxSellerConcessions,
  computeMax,
  validateSellerPays,
  isVaProgram,
  isFhaProgram,
  isUsdaProgram,
  isConventionalProgram,
  formatCurrency,
  getAllowedPct,
  type PropertyType,
  type SellerConcessionInput,
} from './sellerConcessions';
import type { Quote, LoanProgram } from '../domain/types';

// ============================================================================
// Test Helpers
// ============================================================================

function createBaseQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: overrides.id ?? 'quote-1',
    name: overrides.name ?? 'Quote A',
    transactionType: overrides.transactionType ?? 'purchase',
    program: overrides.program ?? 'conventional',
    termYears: overrides.termYears ?? 30,
    fixed: overrides.fixed ?? true,
    rate: overrides.rate ?? 0.065,
    apr: overrides.apr ?? 0.0675,
    salesPrice: overrides.salesPrice,
    downPayment: overrides.downPayment,
    loanAmount: overrides.loanAmount ?? 400000,
    overrideLoanAmount: overrides.overrideLoanAmount,
    pointsPct: overrides.pointsPct,
    buydown: overrides.buydown ?? 'none',
    hoaMonthly: overrides.hoaMonthly,
    debtPayoff: overrides.debtPayoff,
    fees: overrides.fees ?? [],
    sellerConcessions: overrides.sellerConcessions,
  };
}

function createInput(
  program: LoanProgram,
  salesPrice: number,
  loanAmount: number,
  propertyType: PropertyType = 'primaryResidence'
): SellerConcessionInput {
  return { program, salesPrice, loanAmount, propertyType };
}

// ============================================================================
// Conventional Loan Tests - LTV Bands
// ============================================================================

describe('computeMaxSellerConcessions - Conventional', () => {
  describe('primary residence', () => {
    it('returns 3% for LTV > 90%', () => {
      // 95% LTV: $475,000 loan on $500,000 property
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 475000)
      );

      expect(result.maxPct).toBe(0.03);
      expect(result.maxAmount).toBe(15000); // 3% of $500,000
      expect(result.ltv).toBeCloseTo(0.95, 4);
      expect(result.ruleDescription).toContain('3%');
      expect(result.ruleDescription).toContain('>90%');
    });

    it('returns 3% for LTV exactly 90.01%', () => {
      // Just over 90%
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 450050)
      );

      expect(result.maxPct).toBe(0.03);
      expect(result.ltv).toBeGreaterThan(0.9);
    });

    it('returns 6% for LTV exactly 90%', () => {
      // Exactly 90% is in the 75-90% band
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 450000)
      );

      expect(result.maxPct).toBe(0.06);
      expect(result.maxAmount).toBe(30000); // 6% of $500,000
      expect(result.ltv).toBe(0.9);
    });

    it('returns 6% for LTV between 75% and 90%', () => {
      // 80% LTV
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 400000)
      );

      expect(result.maxPct).toBe(0.06);
      expect(result.maxAmount).toBe(30000);
      expect(result.ltv).toBe(0.8);
      expect(result.ruleDescription).toContain('6%');
      expect(result.ruleDescription).toContain('75%-90%');
    });

    it('returns 6% for LTV just above 75%', () => {
      // 75.1% LTV
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 375500)
      );

      expect(result.maxPct).toBe(0.06);
      expect(result.ltv).toBeGreaterThan(0.75);
    });

    it('returns 9% for LTV exactly 75%', () => {
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 375000)
      );

      expect(result.maxPct).toBe(0.09);
      expect(result.maxAmount).toBe(45000); // 9% of $500,000
      expect(result.ltv).toBe(0.75);
    });

    it('returns 9% for LTV below 75%', () => {
      // 60% LTV
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 300000)
      );

      expect(result.maxPct).toBe(0.09);
      expect(result.maxAmount).toBe(45000);
      expect(result.ltv).toBe(0.6);
      expect(result.ruleDescription).toContain('9%');
      expect(result.ruleDescription).toContain('≤75%');
    });
  });

  describe('second home', () => {
    it('uses same LTV rules as primary residence', () => {
      const result = computeMaxSellerConcessions(
        createInput('conventional', 500000, 475000, 'secondHome')
      );

      expect(result.maxPct).toBe(0.03);
      expect(result.ruleDescription).toContain('secondHome');
    });
  });

  describe('investment property', () => {
    it('returns 2% regardless of LTV', () => {
      // High LTV
      const resultHighLtv = computeMaxSellerConcessions(
        createInput('conventional', 500000, 475000, 'investment')
      );
      expect(resultHighLtv.maxPct).toBe(0.02);
      expect(resultHighLtv.maxAmount).toBe(10000);
      expect(resultHighLtv.ruleDescription).toContain('investment');

      // Low LTV
      const resultLowLtv = computeMaxSellerConcessions(
        createInput('conventional', 500000, 300000, 'investment')
      );
      expect(resultLowLtv.maxPct).toBe(0.02);
      expect(resultLowLtv.maxAmount).toBe(10000);
    });
  });
});

// ============================================================================
// FHA Loan Tests
// ============================================================================

describe('computeMaxSellerConcessions - FHA', () => {
  it('returns 6% for FHA loans regardless of LTV', () => {
    // High LTV (96.5%)
    const resultHighLtv = computeMaxSellerConcessions(
      createInput('fha', 400000, 386000)
    );

    expect(resultHighLtv.maxPct).toBe(0.06);
    expect(resultHighLtv.maxAmount).toBe(24000); // 6% of $400,000
    expect(resultHighLtv.ruleDescription).toContain('FHA');
    expect(resultHighLtv.ruleDescription).toContain('6%');
  });

  it('returns 6% for FHA loans at any LTV', () => {
    // Low LTV (70%)
    const result = computeMaxSellerConcessions(
      createInput('fha', 400000, 280000)
    );

    expect(result.maxPct).toBe(0.06);
    expect(result.maxAmount).toBe(24000);
  });
});

// ============================================================================
// USDA Loan Tests
// ============================================================================

describe('computeMaxSellerConcessions - USDA', () => {
  it('returns 6% for USDA loans', () => {
    const result = computeMaxSellerConcessions(
      createInput('usda', 300000, 300000)
    );

    expect(result.maxPct).toBe(0.06);
    expect(result.maxAmount).toBe(18000); // 6% of $300,000
    expect(result.ruleDescription).toContain('USDA');
    expect(result.ruleDescription).toContain('6%');
  });
});

// ============================================================================
// VA Loan Tests
// ============================================================================

describe('computeMaxSellerConcessions - VA', () => {
  it('returns 4% conservative cap for VA loans', () => {
    const result = computeMaxSellerConcessions(
      createInput('va', 500000, 500000)
    );

    expect(result.maxPct).toBe(0.04);
    expect(result.maxAmount).toBe(20000); // 4% of $500,000
    expect(result.ruleDescription).toContain('VA');
    expect(result.ruleDescription).toContain('4%');
  });

  it('includes note about discount points in VA description', () => {
    const result = computeMaxSellerConcessions(
      createInput('va', 500000, 500000)
    );

    expect(result.ruleDescription).toContain('discount points');
  });
});

// ============================================================================
// Special Program Tests
// ============================================================================

describe('computeMaxSellerConcessions - Special Programs', () => {
  it('returns conservative 2% for special programs', () => {
    const specialProgram: LoanProgram = { kind: 'special', code: 'JUMBO-123' };
    const result = computeMaxSellerConcessions(
      createInput(specialProgram, 1000000, 800000)
    );

    expect(result.maxPct).toBe(0.02);
    expect(result.maxAmount).toBe(20000); // 2% of $1,000,000
    expect(result.ruleDescription).toContain('Special program');
    expect(result.ruleDescription).toContain('2%');
  });
});

// ============================================================================
// Edge Cases
// ============================================================================

describe('computeMaxSellerConcessions - Edge Cases', () => {
  it('handles missing sales price with conservative default', () => {
    const result = computeMaxSellerConcessions(
      createInput('conventional', 0, 400000)
    );

    expect(result.maxAmount).toBe(0);
    expect(result.maxPct).toBe(0.02);
    expect(result.ltv).toBe(0);
    expect(result.ruleDescription).toContain('Missing');
  });

  it('handles missing loan amount with conservative default', () => {
    const result = computeMaxSellerConcessions(
      createInput('conventional', 500000, 0)
    );

    expect(result.maxAmount).toBe(0);
    expect(result.maxPct).toBe(0.02);
  });

  it('handles negative values with conservative default', () => {
    const result = computeMaxSellerConcessions(
      createInput('conventional', -500000, 400000)
    );

    expect(result.maxAmount).toBe(0);
    expect(result.maxPct).toBe(0.02);
  });

  it('rounds to cents correctly', () => {
    // $333,333 * 6% = $19,999.98
    const result = computeMaxSellerConcessions(
      createInput('fha', 333333, 300000)
    );

    expect(result.maxAmount).toBe(19999.98);
  });
});

// ============================================================================
// computeMax (Quote wrapper) Tests
// ============================================================================

describe('computeMax', () => {
  it('extracts values from Quote correctly', () => {
    const quote = createBaseQuote({
      program: 'fha',
      salesPrice: 400000,
      loanAmount: 386000,
    });

    const result = computeMax(quote);

    expect(result.maxPct).toBe(0.06);
    expect(result.maxAmount).toBe(24000);
  });

  it('handles quote without salesPrice', () => {
    const quote = createBaseQuote({
      program: 'conventional',
      loanAmount: 400000,
    });

    const result = computeMax(quote);

    expect(result.maxAmount).toBe(0);
    expect(result.ruleDescription).toContain('Missing');
  });

  it('accepts optional propertyType parameter', () => {
    const quote = createBaseQuote({
      program: 'conventional',
      salesPrice: 500000,
      loanAmount: 300000,
    });

    const result = computeMax(quote, 'investment');

    expect(result.maxPct).toBe(0.02);
  });
});

// ============================================================================
// validateSellerPays Tests
// ============================================================================

describe('validateSellerPays', () => {
  describe('within limits', () => {
    it('returns exceeds=false when concessions within limit', () => {
      const quote = createBaseQuote({
        program: 'fha',
        salesPrice: 400000,
        loanAmount: 386000,
        sellerConcessions: { requested: 20000 }, // Under 6% ($24,000)
      });

      const result = validateSellerPays(quote);

      expect(result.exceeds).toBe(false);
      expect(result.overage).toBe(0);
      expect(result.messages).toHaveLength(0);
      expect(result.maxAllowed).toBe(24000);
    });

    it('returns exceeds=false when concessions equal to limit', () => {
      const quote = createBaseQuote({
        program: 'fha',
        salesPrice: 400000,
        loanAmount: 386000,
        sellerConcessions: { requested: 24000 }, // Exactly 6%
      });

      const result = validateSellerPays(quote);

      expect(result.exceeds).toBe(false);
      expect(result.overage).toBe(0);
    });

    it('returns exceeds=false when no concessions requested', () => {
      const quote = createBaseQuote({
        program: 'conventional',
        salesPrice: 500000,
        loanAmount: 400000,
      });

      const result = validateSellerPays(quote);

      expect(result.exceeds).toBe(false);
      expect(result.overage).toBe(0);
    });
  });

  describe('exceeds limits', () => {
    it('returns exceeds=true and calculates overage', () => {
      const quote = createBaseQuote({
        program: 'fha',
        salesPrice: 400000,
        loanAmount: 386000,
        sellerConcessions: { requested: 30000 }, // Over 6% ($24,000)
      });

      const result = validateSellerPays(quote);

      expect(result.exceeds).toBe(true);
      expect(result.overage).toBe(6000); // $30,000 - $24,000
      expect(result.maxAllowed).toBe(24000);
    });

    it('generates warning messages when exceeded', () => {
      const quote = createBaseQuote({
        program: 'conventional',
        salesPrice: 500000,
        loanAmount: 475000, // 95% LTV -> 3% max
        sellerConcessions: { requested: 20000 }, // Over 3% ($15,000)
      });

      const result = validateSellerPays(quote);

      expect(result.messages.length).toBeGreaterThan(0);
      expect(result.messages[0]).toContain('$20,000');
      expect(result.messages[0]).toContain('$15,000');
      expect(result.messages[0]).toContain('$5,000');
      expect(result.messages[0]).toContain('3%');
    });

    it('includes VA-specific guidance for VA loans', () => {
      const quote = createBaseQuote({
        program: 'va',
        salesPrice: 500000,
        loanAmount: 500000, // 100% LTV
        sellerConcessions: { requested: 25000 }, // Over 4% ($20,000)
      });

      const result = validateSellerPays(quote);

      expect(result.exceeds).toBe(true);
      const hasVaGuidance = result.messages.some((m) =>
        m.includes('discount points')
      );
      expect(hasVaGuidance).toBe(true);
    });

    it('includes rule description in messages', () => {
      const quote = createBaseQuote({
        program: 'usda',
        salesPrice: 300000,
        loanAmount: 300000,
        sellerConcessions: { requested: 20000 }, // Over 6% ($18,000)
      });

      const result = validateSellerPays(quote);

      const hasRuleDesc = result.messages.some((m) => m.includes('USDA'));
      expect(hasRuleDesc).toBe(true);
    });
  });

  describe('with property type', () => {
    it('applies investment property rules when specified', () => {
      const quote = createBaseQuote({
        program: 'conventional',
        salesPrice: 500000,
        loanAmount: 300000, // 60% LTV - would be 9% for primary
        sellerConcessions: { requested: 15000 }, // Over 2% ($10,000)
      });

      const result = validateSellerPays(quote, 'investment');

      expect(result.exceeds).toBe(true);
      expect(result.maxAllowed).toBe(10000); // 2% of $500,000
      expect(result.overage).toBe(5000);
    });
  });
});

// ============================================================================
// Program Type Checks
// ============================================================================

describe('program type checks', () => {
  it('isVaProgram returns true for VA', () => {
    expect(isVaProgram('va')).toBe(true);
    expect(isVaProgram('fha')).toBe(false);
    expect(isVaProgram('conventional')).toBe(false);
    expect(isVaProgram({ kind: 'special', code: 'VA-SPECIAL' })).toBe(false);
  });

  it('isFhaProgram returns true for FHA', () => {
    expect(isFhaProgram('fha')).toBe(true);
    expect(isFhaProgram('va')).toBe(false);
    expect(isFhaProgram('conventional')).toBe(false);
  });

  it('isUsdaProgram returns true for USDA', () => {
    expect(isUsdaProgram('usda')).toBe(true);
    expect(isUsdaProgram('fha')).toBe(false);
  });

  it('isConventionalProgram returns true for Conventional', () => {
    expect(isConventionalProgram('conventional')).toBe(true);
    expect(isConventionalProgram('fha')).toBe(false);
    expect(isConventionalProgram({ kind: 'special', code: 'X' })).toBe(false);
  });
});

// ============================================================================
// formatCurrency Tests
// ============================================================================

describe('formatCurrency', () => {
  it('formats positive amounts correctly', () => {
    expect(formatCurrency(1234.56)).toBe('$1,234.56');
  });

  it('formats zero correctly', () => {
    expect(formatCurrency(0)).toBe('$0.00');
  });

  it('formats large amounts with commas', () => {
    expect(formatCurrency(1234567.89)).toBe('$1,234,567.89');
  });

  it('formats negative amounts', () => {
    expect(formatCurrency(-1234.56)).toBe('-$1,234.56');
  });

  it('rounds to cents', () => {
    expect(formatCurrency(1234.567)).toBe('$1,234.57');
  });
});

// ============================================================================
// getAllowedPct Tests
// ============================================================================

describe('getAllowedPct', () => {
  it('returns correct percentage for conventional by LTV', () => {
    expect(getAllowedPct('conventional', 0.95)).toBe(0.03);
    expect(getAllowedPct('conventional', 0.85)).toBe(0.06);
    expect(getAllowedPct('conventional', 0.70)).toBe(0.09);
  });

  it('returns 2% for conventional investment', () => {
    expect(getAllowedPct('conventional', 0.70, 'investment')).toBe(0.02);
  });

  it('returns 6% for FHA at any LTV', () => {
    expect(getAllowedPct('fha', 0.95)).toBe(0.06);
    expect(getAllowedPct('fha', 0.70)).toBe(0.06);
  });

  it('returns 6% for USDA', () => {
    expect(getAllowedPct('usda', 0.90)).toBe(0.06);
  });

  it('returns 4% for VA', () => {
    expect(getAllowedPct('va', 1.0)).toBe(0.04);
  });

  it('returns 2% for special programs', () => {
    expect(getAllowedPct({ kind: 'special', code: 'X' }, 0.80)).toBe(0.02);
  });
});

// ============================================================================
// Boundary Tests
// ============================================================================

describe('boundary tests', () => {
  it('handles LTV at exactly 75%', () => {
    const result = computeMaxSellerConcessions(
      createInput('conventional', 400000, 300000)
    );
    expect(result.ltv).toBe(0.75);
    expect(result.maxPct).toBe(0.09); // Should be in 9% band
  });

  it('handles LTV at exactly 90%', () => {
    const result = computeMaxSellerConcessions(
      createInput('conventional', 500000, 450000)
    );
    expect(result.ltv).toBe(0.9);
    expect(result.maxPct).toBe(0.06); // Should be in 6% band
  });

  it('handles 100% LTV (VA/USDA scenarios)', () => {
    const resultVa = computeMaxSellerConcessions(
      createInput('va', 400000, 400000)
    );
    expect(resultVa.ltv).toBe(1.0);
    expect(resultVa.maxPct).toBe(0.04);

    const resultUsda = computeMaxSellerConcessions(
      createInput('usda', 300000, 300000)
    );
    expect(resultUsda.ltv).toBe(1.0);
    expect(resultUsda.maxPct).toBe(0.06);
  });
});

// ============================================================================
// Real-World Scenarios
// ============================================================================

describe('real-world scenarios', () => {
  it('first-time buyer with FHA 3.5% down', () => {
    // $350,000 home, 3.5% down = $337,750 loan, 96.5% LTV
    const quote = createBaseQuote({
      program: 'fha',
      salesPrice: 350000,
      loanAmount: 337750,
      sellerConcessions: { requested: 15000 }, // Under 6% ($21,000)
    });

    const result = validateSellerPays(quote);

    expect(result.exceeds).toBe(false);
    expect(result.maxAllowed).toBe(21000);
  });

  it('conventional buyer with 20% down', () => {
    // $500,000 home, 20% down = $400,000 loan, 80% LTV -> 6% max
    const quote = createBaseQuote({
      program: 'conventional',
      salesPrice: 500000,
      loanAmount: 400000,
      sellerConcessions: { requested: 25000 }, // Under 6% ($30,000)
    });

    const result = validateSellerPays(quote);

    expect(result.exceeds).toBe(false);
    expect(result.maxAllowed).toBe(30000);
  });

  it('VA buyer with 0% down requesting too much', () => {
    // $450,000 home, 0% down, 100% LTV -> 4% max ($18,000)
    const quote = createBaseQuote({
      program: 'va',
      salesPrice: 450000,
      loanAmount: 450000,
      sellerConcessions: { requested: 20000 }, // Over 4%
    });

    const result = validateSellerPays(quote);

    expect(result.exceeds).toBe(true);
    expect(result.overage).toBe(2000);
    expect(result.maxAllowed).toBe(18000);
  });

  it('investment property with low LTV still capped at 2%', () => {
    // $600,000 property, 50% down = $300,000 loan, 50% LTV
    // Would be 9% for primary, but 2% for investment
    const quote = createBaseQuote({
      program: 'conventional',
      salesPrice: 600000,
      loanAmount: 300000,
      sellerConcessions: { requested: 15000 }, // Over 2% ($12,000)
    });

    const result = validateSellerPays(quote, 'investment');

    expect(result.exceeds).toBe(true);
    expect(result.overage).toBe(3000);
    expect(result.maxAllowed).toBe(12000);
  });

  it('low down payment conventional buyer capped at 3%', () => {
    // $400,000 home, 5% down = $380,000 loan, 95% LTV -> 3% max
    const quote = createBaseQuote({
      program: 'conventional',
      salesPrice: 400000,
      loanAmount: 380000,
      sellerConcessions: { requested: 12000 }, // Exactly 3%
    });

    const result = validateSellerPays(quote);

    expect(result.exceeds).toBe(false);
    expect(result.maxAllowed).toBe(12000);
  });
});
