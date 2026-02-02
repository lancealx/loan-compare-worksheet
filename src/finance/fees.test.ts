import { describe, it, expect } from 'vitest';
import {
  groupFeesByCategory,
  sumFeesByCategory,
  calculateCategoryTotals,
  sumAllFees,
  calculateFeeBreakdown,
  getEffectiveLoanAmount,
  calculatePurchaseCashToClose,
  calculateRefinanceCashToClose,
  calculateCashToClose,
  isRefinance,
  isPurchase,
  effectiveSellerConcessions,
} from './fees';
import type { Quote, FeeLine } from '../domain/types';

// ============================================================================
// Test Helpers
// ============================================================================

function createFeeLine(
  overrides: Partial<FeeLine> & { label: string; amount: number }
): FeeLine {
  return {
    id: overrides.id ?? `fee-${overrides.label}`,
    label: overrides.label,
    amount: overrides.amount,
    category: overrides.category ?? 'closingCosts',
    editable: overrides.editable,
  };
}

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

// ============================================================================
// Category Totals and Summing Utilities Tests
// ============================================================================

describe('groupFeesByCategory', () => {
  it('groups fee lines by their category', () => {
    const fees: FeeLine[] = [
      createFeeLine({ label: 'Title Insurance', amount: 1500, category: 'closingCosts' }),
      createFeeLine({ label: 'Property Taxes', amount: 2000, category: 'prepaids' }),
      createFeeLine({ label: 'Attorney Review', amount: 750, category: 'attorney' }),
      createFeeLine({ label: 'Other Fee', amount: 100, category: 'other' }),
      createFeeLine({ label: 'Appraisal', amount: 550, category: 'closingCosts' }),
    ];

    const grouped = groupFeesByCategory(fees);

    expect(grouped.closingCosts).toHaveLength(2);
    expect(grouped.prepaids).toHaveLength(1);
    expect(grouped.attorney).toHaveLength(1);
    expect(grouped.other).toHaveLength(1);
  });

  it('returns empty arrays for categories with no fees', () => {
    const fees: FeeLine[] = [
      createFeeLine({ label: 'Title', amount: 1000, category: 'closingCosts' }),
    ];

    const grouped = groupFeesByCategory(fees);

    expect(grouped.closingCosts).toHaveLength(1);
    expect(grouped.prepaids).toHaveLength(0);
    expect(grouped.attorney).toHaveLength(0);
    expect(grouped.other).toHaveLength(0);
  });

  it('handles empty fee array', () => {
    const grouped = groupFeesByCategory([]);

    expect(grouped.closingCosts).toHaveLength(0);
    expect(grouped.prepaids).toHaveLength(0);
    expect(grouped.attorney).toHaveLength(0);
    expect(grouped.other).toHaveLength(0);
  });
});

describe('sumFeesByCategory', () => {
  const fees: FeeLine[] = [
    createFeeLine({ label: 'Title', amount: 1500, category: 'closingCosts' }),
    createFeeLine({ label: 'Appraisal', amount: 550, category: 'closingCosts' }),
    createFeeLine({ label: 'Taxes', amount: 2000, category: 'prepaids' }),
  ];

  it('sums fees for closingCosts category', () => {
    expect(sumFeesByCategory(fees, 'closingCosts')).toBe(2050);
  });

  it('sums fees for prepaids category', () => {
    expect(sumFeesByCategory(fees, 'prepaids')).toBe(2000);
  });

  it('returns 0 for category with no fees', () => {
    expect(sumFeesByCategory(fees, 'attorney')).toBe(0);
    expect(sumFeesByCategory(fees, 'other')).toBe(0);
  });

  it('rounds to cents', () => {
    const feesWithDecimals: FeeLine[] = [
      createFeeLine({ label: 'Fee 1', amount: 100.333, category: 'closingCosts' }),
      createFeeLine({ label: 'Fee 2', amount: 200.666, category: 'closingCosts' }),
    ];
    expect(sumFeesByCategory(feesWithDecimals, 'closingCosts')).toBe(301);
  });
});

describe('calculateCategoryTotals', () => {
  it('calculates totals for all categories', () => {
    const fees: FeeLine[] = [
      createFeeLine({ label: 'Title', amount: 1500, category: 'closingCosts' }),
      createFeeLine({ label: 'Recording', amount: 200, category: 'closingCosts' }),
      createFeeLine({ label: 'Taxes', amount: 2000, category: 'prepaids' }),
      createFeeLine({ label: 'Insurance', amount: 1200, category: 'prepaids' }),
      createFeeLine({ label: 'Attorney', amount: 750, category: 'attorney' }),
      createFeeLine({ label: 'Other', amount: 50, category: 'other' }),
    ];

    const totals = calculateCategoryTotals(fees);

    expect(totals.closingCosts).toBe(1700);
    expect(totals.prepaids).toBe(3200);
    expect(totals.attorney).toBe(750);
    expect(totals.other).toBe(50);
  });

  it('handles empty fees array', () => {
    const totals = calculateCategoryTotals([]);

    expect(totals.closingCosts).toBe(0);
    expect(totals.prepaids).toBe(0);
    expect(totals.attorney).toBe(0);
    expect(totals.other).toBe(0);
  });
});

describe('sumAllFees', () => {
  it('sums all fee amounts', () => {
    const fees: FeeLine[] = [
      createFeeLine({ label: 'Title', amount: 1500, category: 'closingCosts' }),
      createFeeLine({ label: 'Taxes', amount: 2000, category: 'prepaids' }),
      createFeeLine({ label: 'Attorney', amount: 750, category: 'attorney' }),
    ];

    expect(sumAllFees(fees)).toBe(4250);
  });

  it('returns 0 for empty array', () => {
    expect(sumAllFees([])).toBe(0);
  });

  it('rounds to cents', () => {
    const fees: FeeLine[] = [
      createFeeLine({ label: 'Fee 1', amount: 100.001, category: 'closingCosts' }),
      createFeeLine({ label: 'Fee 2', amount: 200.009, category: 'prepaids' }),
    ];
    expect(sumAllFees(fees)).toBe(300.01);
  });
});

// ============================================================================
// Fee Breakdown Tests
// ============================================================================

describe('calculateFeeBreakdown', () => {
  it('calculates complete fee breakdown', () => {
    const quote = createBaseQuote({
      loanAmount: 400000,
      pointsPct: 0.01,
      fees: [
        createFeeLine({ label: 'Title', amount: 1500, category: 'closingCosts' }),
        createFeeLine({ label: 'Recording', amount: 200, category: 'closingCosts' }),
        createFeeLine({ label: 'Taxes', amount: 2000, category: 'prepaids' }),
        createFeeLine({ label: 'Insurance', amount: 1200, category: 'prepaids' }),
        createFeeLine({ label: 'Attorney', amount: 750, category: 'attorney' }),
        createFeeLine({ label: 'Other', amount: 50, category: 'other' }),
      ],
    });

    const breakdown = calculateFeeBreakdown(quote);

    expect(breakdown.closingCostsTotal).toBe(1700);
    expect(breakdown.prepaidsTotal).toBe(3200);
    expect(breakdown.attorneyTotal).toBe(750);
    expect(breakdown.otherTotal).toBe(50);
    expect(breakdown.pointsCost).toBe(4000); // 400000 * 0.01
    expect(breakdown.grandTotal).toBe(5700); // 1700 + 3200 + 750 + 50
    expect(breakdown.totalsByCategory).toEqual({
      closingCosts: 1700,
      prepaids: 3200,
      attorney: 750,
      other: 50,
    });
  });

  it('handles quote with no fees', () => {
    const quote = createBaseQuote({
      loanAmount: 400000,
      pointsPct: 0.02,
      fees: [],
    });

    const breakdown = calculateFeeBreakdown(quote);

    expect(breakdown.closingCostsTotal).toBe(0);
    expect(breakdown.prepaidsTotal).toBe(0);
    expect(breakdown.attorneyTotal).toBe(0);
    expect(breakdown.otherTotal).toBe(0);
    expect(breakdown.pointsCost).toBe(8000);
    expect(breakdown.grandTotal).toBe(0);
  });

  it('handles quote with no points', () => {
    const quote = createBaseQuote({
      loanAmount: 400000,
      pointsPct: undefined,
      fees: [createFeeLine({ label: 'Title', amount: 1000, category: 'closingCosts' })],
    });

    const breakdown = calculateFeeBreakdown(quote);

    expect(breakdown.pointsCost).toBe(0);
  });
});

// ============================================================================
// Effective Loan Amount Tests
// ============================================================================

describe('getEffectiveLoanAmount', () => {
  it('uses override loan amount when flag is set', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 425000,
      overrideLoanAmount: true,
    });

    expect(getEffectiveLoanAmount(quote)).toBe(425000);
  });

  it('calculates loan amount from sales price and down payment for purchase', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 0,
      overrideLoanAmount: false,
    });

    expect(getEffectiveLoanAmount(quote)).toBe(400000);
  });

  it('uses provided loan amount for refinance', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 350000,
      overrideLoanAmount: false,
    });

    expect(getEffectiveLoanAmount(quote)).toBe(350000);
  });

  it('handles missing sales price for purchase', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: undefined,
      downPayment: 50000,
      loanAmount: 400000,
      overrideLoanAmount: false,
    });

    expect(getEffectiveLoanAmount(quote)).toBe(0);
  });

  it('handles missing down payment for purchase', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 500000,
      downPayment: undefined,
      loanAmount: 500000,
      overrideLoanAmount: false,
    });

    expect(getEffectiveLoanAmount(quote)).toBe(500000);
  });
});

// ============================================================================
// Purchase Cash-to-Close Tests
// ============================================================================

describe('calculatePurchaseCashToClose', () => {
  it('calculates cash-to-close for a typical purchase scenario', () => {
    // Hand-calculated example:
    // Sales price: $500,000
    // Down payment: $100,000 (20%)
    // Loan amount: $400,000
    // Closing costs: $3,000
    // Prepaids: $4,000
    // Points: $4,000 (1%)
    // Total: $100,000 + $3,000 + $4,000 + $4,000 = $111,000
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 400000,
      pointsPct: 0.01,
      fees: [
        createFeeLine({ label: 'Title', amount: 2000, category: 'closingCosts' }),
        createFeeLine({ label: 'Recording', amount: 1000, category: 'closingCosts' }),
        createFeeLine({ label: 'Taxes', amount: 2500, category: 'prepaids' }),
        createFeeLine({ label: 'Insurance', amount: 1500, category: 'prepaids' }),
      ],
    });

    const result = calculatePurchaseCashToClose({ quote });

    expect(result.downPayment).toBe(100000);
    expect(result.closingCostsTotal).toBe(3000);
    expect(result.prepaidsTotal).toBe(4000);
    expect(result.pointsCost).toBe(4000);
    expect(result.cashToClose).toBe(111000);
  });

  it('includes buydown subsidy in cash-to-close', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Title', amount: 2000, category: 'closingCosts' })],
    });

    const result = calculatePurchaseCashToClose({
      quote,
      buydownSubsidy: 5000,
    });

    // 80000 + 2000 + 5000 = 87000
    expect(result.buydownSubsidy).toBe(5000);
    expect(result.cashToClose).toBe(87000);
  });

  it('reduces cash-to-close with seller concessions', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Title', amount: 5000, category: 'closingCosts' })],
      sellerConcessions: { requested: 3000 },
    });

    const result = calculatePurchaseCashToClose({ quote });

    // 80000 + 5000 - 3000 = 82000
    expect(result.sellerConcessions).toBe(3000);
    expect(result.cashToClose).toBe(82000);
  });

  it('caps seller concessions at maximum when provided', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Title', amount: 5000, category: 'closingCosts' })],
      sellerConcessions: { requested: 20000 },
    });

    const result = calculatePurchaseCashToClose({
      quote,
      sellerConcessionMax: 10000,
    });

    // 80000 + 5000 - 10000 = 75000
    expect(result.sellerConcessions).toBe(10000);
    expect(result.cashToClose).toBe(75000);
  });

  it('does not allow cash-to-close to go below $0', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 400000,
      downPayment: 0,
      loanAmount: 400000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Title', amount: 5000, category: 'closingCosts' })],
      sellerConcessions: { requested: 50000 },
    });

    const result = calculatePurchaseCashToClose({ quote });

    expect(result.cashToClose).toBe(0);
  });

  it('handles zero down payment purchase', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 300000,
      downPayment: 0,
      loanAmount: 300000,
      pointsPct: 0,
      fees: [],
    });

    const result = calculatePurchaseCashToClose({ quote });

    expect(result.downPayment).toBe(0);
    expect(result.cashToClose).toBe(0);
  });

  it('handles purchase with no fees', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      pointsPct: 0,
      fees: [],
    });

    const result = calculatePurchaseCashToClose({ quote });

    expect(result.cashToClose).toBe(80000);
  });
});

// ============================================================================
// Refinance Cash-to-Close Tests
// ============================================================================

describe('calculateRefinanceCashToClose', () => {
  it('calculates cash-to-close for a typical refinance', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 350000,
      pointsPct: 0.005,
      debtPayoff: 340000,
      fees: [
        createFeeLine({ label: 'Title', amount: 1500, category: 'closingCosts' }),
        createFeeLine({ label: 'Appraisal', amount: 500, category: 'closingCosts' }),
        createFeeLine({ label: 'Prepaids', amount: 2000, category: 'prepaids' }),
      ],
    });

    const result = calculateRefinanceCashToClose({ quote });

    // 1500 + 500 + 2000 + 1750 (points) = 5750
    expect(result.downPayment).toBe(0);
    expect(result.closingCostsTotal).toBe(2000);
    expect(result.prepaidsTotal).toBe(2000);
    expect(result.pointsCost).toBe(1750);
    expect(result.debtPayoff).toBe(340000);
    expect(result.cashToClose).toBe(5750);
  });

  it('applies lender credits (seller concessions) for refinance', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 300000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Closing', amount: 3000, category: 'closingCosts' })],
      sellerConcessions: { requested: 1500 },
    });

    const result = calculateRefinanceCashToClose({ quote });

    // 3000 - 1500 = 1500
    expect(result.sellerConcessions).toBe(1500);
    expect(result.cashToClose).toBe(1500);
  });

  it('does not allow refinance cash-to-close to go below $0', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 300000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Closing', amount: 1000, category: 'closingCosts' })],
      sellerConcessions: { requested: 5000 },
    });

    const result = calculateRefinanceCashToClose({ quote });

    expect(result.cashToClose).toBe(0);
  });

  it('includes buydown subsidy in refinance', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 300000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Closing', amount: 2000, category: 'closingCosts' })],
    });

    const result = calculateRefinanceCashToClose({
      quote,
      buydownSubsidy: 3000,
    });

    // 2000 + 3000 = 5000
    expect(result.buydownSubsidy).toBe(3000);
    expect(result.cashToClose).toBe(5000);
  });

  it('handles cash-out refinance', () => {
    const quote = createBaseQuote({
      transactionType: 'cashOutRefi',
      loanAmount: 400000,
      debtPayoff: 300000,
      pointsPct: 0,
      fees: [createFeeLine({ label: 'Closing', amount: 3000, category: 'closingCosts' })],
    });

    const result = calculateRefinanceCashToClose({ quote });

    expect(result.debtPayoff).toBe(300000);
    expect(result.cashToClose).toBe(3000);
  });
});

// ============================================================================
// Combined Cash-to-Close Router Tests
// ============================================================================

describe('calculateCashToClose', () => {
  it('routes purchase transactions to purchase calculator', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      fees: [],
    });

    const result = calculateCashToClose({ quote });

    expect(result.downPayment).toBe(80000);
    expect(result.cashToClose).toBe(80000);
  });

  it('routes refinance transactions to refinance calculator', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 300000,
      fees: [createFeeLine({ label: 'Closing', amount: 2500, category: 'closingCosts' })],
    });

    const result = calculateCashToClose({ quote });

    expect(result.downPayment).toBe(0);
    expect(result.cashToClose).toBe(2500);
  });

  it('routes cash-out refinance to refinance calculator', () => {
    const quote = createBaseQuote({
      transactionType: 'cashOutRefi',
      loanAmount: 400000,
      debtPayoff: 300000,
      fees: [createFeeLine({ label: 'Closing', amount: 3500, category: 'closingCosts' })],
    });

    const result = calculateCashToClose({ quote });

    expect(result.debtPayoff).toBe(300000);
    expect(result.cashToClose).toBe(3500);
  });
});

// ============================================================================
// Utility Function Tests
// ============================================================================

describe('isRefinance', () => {
  it('returns true for refinance', () => {
    expect(isRefinance('refinance')).toBe(true);
  });

  it('returns true for cashOutRefi', () => {
    expect(isRefinance('cashOutRefi')).toBe(true);
  });

  it('returns false for purchase', () => {
    expect(isRefinance('purchase')).toBe(false);
  });
});

describe('isPurchase', () => {
  it('returns true for purchase', () => {
    expect(isPurchase('purchase')).toBe(true);
  });

  it('returns false for refinance', () => {
    expect(isPurchase('refinance')).toBe(false);
  });

  it('returns false for cashOutRefi', () => {
    expect(isPurchase('cashOutRefi')).toBe(false);
  });
});

describe('effectiveSellerConcessions', () => {
  it('returns requested amount when no max', () => {
    expect(effectiveSellerConcessions(5000, undefined)).toBe(5000);
  });

  it('returns requested amount when under max', () => {
    expect(effectiveSellerConcessions(5000, 10000)).toBe(5000);
  });

  it('caps at max when requested exceeds max', () => {
    expect(effectiveSellerConcessions(15000, 10000)).toBe(10000);
  });

  it('returns max when exactly at max', () => {
    expect(effectiveSellerConcessions(10000, 10000)).toBe(10000);
  });
});

// ============================================================================
// Real-World Scenario Tests
// ============================================================================

describe('real-world scenarios', () => {
  it('calculates typical $500k purchase with 20% down', () => {
    // Common scenario: $500k home, 20% down, 6.5% rate, 1 point
    const quote = createBaseQuote({
      transactionType: 'purchase',
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 400000,
      rate: 0.065,
      pointsPct: 0.01,
      fees: [
        // Typical closing costs
        createFeeLine({ label: 'Origination', amount: 2000, category: 'closingCosts' }),
        createFeeLine({ label: 'Appraisal', amount: 550, category: 'closingCosts' }),
        createFeeLine({ label: 'Title Insurance', amount: 2500, category: 'closingCosts' }),
        createFeeLine({ label: 'Recording', amount: 150, category: 'closingCosts' }),
        createFeeLine({ label: 'Survey', amount: 400, category: 'closingCosts' }),
        // Typical prepaids
        createFeeLine({ label: 'Homeowners Insurance', amount: 1500, category: 'prepaids' }),
        createFeeLine({ label: 'Property Tax Escrow', amount: 3000, category: 'prepaids' }),
        createFeeLine({ label: 'Interest Prepaid', amount: 800, category: 'prepaids' }),
      ],
    });

    const result = calculateCashToClose({ quote });

    // Down payment: $100,000
    // Closing costs: $5,600
    // Prepaids: $5,300
    // Points: $4,000 (1% of $400k)
    // Total: ~$114,900
    expect(result.downPayment).toBe(100000);
    expect(result.closingCostsTotal).toBe(5600);
    expect(result.prepaidsTotal).toBe(5300);
    expect(result.pointsCost).toBe(4000);
    expect(result.cashToClose).toBe(114900);
  });

  it('calculates FHA purchase with 3.5% down and seller concessions', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      program: 'fha',
      salesPrice: 300000,
      downPayment: 10500, // 3.5%
      loanAmount: 289500,
      pointsPct: 0,
      fees: [
        createFeeLine({ label: 'Closing Costs', amount: 4500, category: 'closingCosts' }),
        createFeeLine({ label: 'Prepaids', amount: 3000, category: 'prepaids' }),
      ],
      sellerConcessions: { requested: 5000 },
    });

    const result = calculateCashToClose({ quote });

    // $10,500 + $4,500 + $3,000 - $5,000 = $13,000
    expect(result.sellerConcessions).toBe(5000);
    expect(result.cashToClose).toBe(13000);
  });

  it('calculates VA purchase with no down payment', () => {
    const quote = createBaseQuote({
      transactionType: 'purchase',
      program: 'va',
      salesPrice: 400000,
      downPayment: 0,
      loanAmount: 400000,
      pointsPct: 0,
      fees: [
        createFeeLine({ label: 'VA Funding Fee', amount: 9200, category: 'closingCosts' }),
        createFeeLine({ label: 'Other Closing', amount: 2500, category: 'closingCosts' }),
        createFeeLine({ label: 'Prepaids', amount: 4000, category: 'prepaids' }),
      ],
    });

    const result = calculateCashToClose({ quote });

    // $0 + $11,700 + $4,000 = $15,700
    expect(result.downPayment).toBe(0);
    expect(result.cashToClose).toBe(15700);
  });

  it('calculates rate-term refinance to lower rate', () => {
    const quote = createBaseQuote({
      transactionType: 'refinance',
      loanAmount: 350000,
      debtPayoff: 340000,
      rate: 0.055,
      pointsPct: 0.005, // 0.5 points
      fees: [
        createFeeLine({ label: 'Title', amount: 1800, category: 'closingCosts' }),
        createFeeLine({ label: 'Appraisal', amount: 550, category: 'closingCosts' }),
        createFeeLine({ label: 'Prepaids', amount: 2500, category: 'prepaids' }),
      ],
    });

    const result = calculateCashToClose({ quote });

    // $2,350 + $2,500 + $1,750 (points) = $6,600
    expect(result.debtPayoff).toBe(340000);
    expect(result.pointsCost).toBe(1750);
    expect(result.cashToClose).toBe(6600);
  });

  it('verifies points cost matches percentage accurately', () => {
    const loanAmounts = [250000, 325000, 400000, 550000];
    const pointsPcts = [0.005, 0.01, 0.015, 0.02];

    for (const loanAmount of loanAmounts) {
      for (const pointsPct of pointsPcts) {
        const quote = createBaseQuote({
          transactionType: 'refinance',
          loanAmount,
          pointsPct,
          fees: [],
        });

        const result = calculateCashToClose({ quote });
        const expectedPoints = loanAmount * pointsPct;

        expect(result.pointsCost).toBeCloseTo(expectedPoints, 2);
      }
    }
  });
});
