import { describe, it, expect } from 'vitest';
import type { Quote } from '@/domain/types';
import {
  calculatePITI,
  calculateQuoteCashToClose,
  compareBetterPayment,
  compareBetterCashToClose,
  calculateBreakEven,
  generateExplanation,
  compareQuotes,
} from './compare';

/**
 * Create a basic purchase quote for testing.
 */
function createTestQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: 'test-quote-1',
    name: 'Quote A',
    transactionType: 'purchase',
    program: 'conventional',
    termYears: 30,
    fixed: true,
    rate: 0.065, // 6.5%
    apr: 0.067,
    salesPrice: 400000,
    downPayment: 80000,
    loanAmount: 320000,
    overrideLoanAmount: false,
    pointsPct: 0,
    buydown: 'none',
    fees: [],
    ...overrides,
  };
}

describe('calculatePITI', () => {
  it('calculates PITI with default estimates', () => {
    const quote = createTestQuote({
      loanAmount: 320000,
      rate: 0.065,
      termYears: 30,
      salesPrice: 400000,
    });

    const result = calculatePITI(quote);

    expect(result.pAndI).toBeGreaterThan(0);
    expect(result.piti).toBeGreaterThan(result.pAndI); // PITI > P&I due to taxes/insurance
  });

  it('uses provided tax and insurance', () => {
    const quote = createTestQuote({
      loanAmount: 320000,
      rate: 0.065,
      termYears: 30,
    });

    const result = calculatePITI(quote, 500, 200);

    // With known values, we can verify the calculation
    expect(result.pAndI).toBeCloseTo(2022.67, 0);
    expect(result.piti).toBeCloseTo(2022.67 + 500 + 200, 0);
  });

  it('includes HOA in PITI when provided', () => {
    const quote = createTestQuote({
      loanAmount: 320000,
      rate: 0.065,
      termYears: 30,
      hoaMonthly: 300,
    });

    const withHoa = calculatePITI(quote, 500, 200);
    const withoutHoa = calculatePITI(
      createTestQuote({
        loanAmount: 320000,
        rate: 0.065,
        termYears: 30,
      }),
      500,
      200
    );

    expect(withHoa.piti - withoutHoa.piti).toBeCloseTo(300, 0);
  });

  it('uses loan amount for estimates when sales price not available', () => {
    const quote = createTestQuote({
      transactionType: 'refinance',
      salesPrice: undefined,
      loanAmount: 300000,
    });

    const result = calculatePITI(quote);

    expect(result.pAndI).toBeGreaterThan(0);
    expect(result.piti).toBeGreaterThan(result.pAndI);
  });
});

describe('calculateQuoteCashToClose', () => {
  it('calculates cash-to-close for purchase with down payment', () => {
    const quote = createTestQuote({
      downPayment: 80000,
      fees: [
        { id: '1', label: 'Origination', amount: 2000, category: 'closingCosts' },
        { id: '2', label: 'Title', amount: 1500, category: 'closingCosts' },
      ],
    });

    const result = calculateQuoteCashToClose(quote);

    // Should include down payment + fees
    expect(result).toBeGreaterThan(80000);
  });

  it('includes buydown subsidy in cash-to-close', () => {
    const quoteWithBuydown = createTestQuote({
      buydown: '2-1',
      rate: 0.065,
      loanAmount: 320000,
      termYears: 30,
    });

    const quoteWithoutBuydown = createTestQuote({
      buydown: 'none',
      rate: 0.065,
      loanAmount: 320000,
      termYears: 30,
    });

    const withBuydown = calculateQuoteCashToClose(quoteWithBuydown);
    const withoutBuydown = calculateQuoteCashToClose(quoteWithoutBuydown);

    // With buydown should have higher cash-to-close
    expect(withBuydown).toBeGreaterThan(withoutBuydown);
  });

  it('handles refinance without down payment', () => {
    const quote = createTestQuote({
      transactionType: 'refinance',
      salesPrice: undefined,
      downPayment: undefined,
      loanAmount: 280000,
      fees: [
        { id: '1', label: 'Origination', amount: 2000, category: 'closingCosts' },
      ],
    });

    const result = calculateQuoteCashToClose(quote);

    expect(result).toBeGreaterThanOrEqual(0);
  });
});

describe('compareBetterPayment', () => {
  it('returns A as winner when Quote A has lower payment', () => {
    const result = compareBetterPayment(2000, 2500);

    expect(result.winner).toBe('A');
    expect(result.winnerValue).toBe(2000);
    expect(result.difference).toBe(500);
  });

  it('returns B as winner when Quote B has lower payment', () => {
    const result = compareBetterPayment(2500, 2000);

    expect(result.winner).toBe('B');
    expect(result.winnerValue).toBe(2000);
    expect(result.difference).toBe(500);
  });

  it('returns tie when payments are equal', () => {
    const result = compareBetterPayment(2000, 2000);

    expect(result.winner).toBe('tie');
    expect(result.winnerValue).toBe(2000);
    expect(result.difference).toBe(0);
  });

  it('handles very small differences', () => {
    const result = compareBetterPayment(2000.01, 2000.05);

    expect(result.winner).toBe('A');
    expect(result.difference).toBeCloseTo(0.04, 2);
  });
});

describe('compareBetterCashToClose', () => {
  it('returns A as winner when Quote A has lower cash-to-close', () => {
    const result = compareBetterCashToClose(50000, 60000);

    expect(result.winner).toBe('A');
    expect(result.winnerValue).toBe(50000);
    expect(result.difference).toBe(10000);
  });

  it('returns B as winner when Quote B has lower cash-to-close', () => {
    const result = compareBetterCashToClose(60000, 50000);

    expect(result.winner).toBe('B');
    expect(result.winnerValue).toBe(50000);
    expect(result.difference).toBe(10000);
  });

  it('returns tie when cash-to-close are equal', () => {
    const result = compareBetterCashToClose(50000, 50000);

    expect(result.winner).toBe('tie');
    expect(result.winnerValue).toBe(50000);
    expect(result.difference).toBe(0);
  });
});

describe('calculateBreakEven', () => {
  it('calculates break-even when one quote has higher upfront but lower payment', () => {
    // Quote A: higher upfront ($60k), lower payment ($2000)
    // Quote B: lower upfront ($50k), higher payment ($2500)
    // Difference: $10k upfront, $500/month savings
    // Break-even: 10000 / 500 = 20 months
    const result = calculateBreakEven(60000, 50000, 2000, 2500);

    expect(result.months).toBe(20);
    expect(result.higherUpfrontQuote).toBe('A');
    expect(result.higherPaymentQuote).toBe('B');
    expect(result.upfrontDifference).toBe(10000);
    expect(result.monthlySavings).toBe(500);
  });

  it('calculates break-even for opposite scenario', () => {
    // Quote A: lower upfront ($50k), higher payment ($2500)
    // Quote B: higher upfront ($60k), lower payment ($2000)
    const result = calculateBreakEven(50000, 60000, 2500, 2000);

    expect(result.months).toBe(20);
    expect(result.higherUpfrontQuote).toBe('B');
    expect(result.higherPaymentQuote).toBe('A');
  });

  it('returns null when one quote is better in both dimensions', () => {
    // Quote A: higher upfront AND higher payment (worse in both)
    const result = calculateBreakEven(60000, 50000, 2500, 2000);

    expect(result.months).toBeNull();
    expect(result.higherUpfrontQuote).toBe('A');
    expect(result.higherPaymentQuote).toBe('A');
  });

  it('returns null for tied upfront costs', () => {
    const result = calculateBreakEven(50000, 50000, 2000, 2500);

    expect(result.months).toBeNull();
    expect(result.higherUpfrontQuote).toBe('tie');
  });

  it('returns null for tied monthly payments', () => {
    const result = calculateBreakEven(60000, 50000, 2000, 2000);

    expect(result.months).toBeNull();
    expect(result.higherPaymentQuote).toBe('tie');
  });

  it('rounds up break-even months', () => {
    // Difference: $10k upfront, $600/month savings
    // 10000 / 600 = 16.67 -> rounds to 17
    const result = calculateBreakEven(60000, 50000, 2000, 2600);

    expect(result.months).toBe(17);
  });

  it('handles large break-even periods', () => {
    // Small monthly savings relative to upfront difference
    // $50k upfront diff, $100/month = 500 months (41+ years)
    const result = calculateBreakEven(100000, 50000, 2000, 2100);

    expect(result.months).toBe(500);
  });
});

describe('generateExplanation', () => {
  it('handles tie in both dimensions', () => {
    const result = generateExplanation(
      { winner: 'tie', winnerValue: 2000, difference: 0 },
      { winner: 'tie', winnerValue: 50000, difference: 0 },
      { months: null, higherUpfrontQuote: 'tie', higherPaymentQuote: 'tie', upfrontDifference: 0, monthlySavings: 0 }
    );

    expect(result).toBe('Both quotes have the same monthly payment and cash-to-close.');
  });

  it('handles tie in payment only', () => {
    const result = generateExplanation(
      { winner: 'tie', winnerValue: 2000, difference: 0 },
      { winner: 'A', winnerValue: 50000, difference: 5000 },
      { months: null, higherUpfrontQuote: 'B', higherPaymentQuote: 'tie', upfrontDifference: 5000, monthlySavings: 0 }
    );

    expect(result).toContain('Both quotes have the same monthly payment');
    expect(result).toContain('Quote A');
    expect(result).toContain('$5,000 lower upfront costs');
  });

  it('handles tie in cash-to-close only', () => {
    const result = generateExplanation(
      { winner: 'A', winnerValue: 2000, difference: 200 },
      { winner: 'tie', winnerValue: 50000, difference: 0 },
      { months: null, higherUpfrontQuote: 'tie', higherPaymentQuote: 'B', upfrontDifference: 0, monthlySavings: 200 }
    );

    expect(result).toContain('Both quotes have the same cash-to-close');
    expect(result).toContain('Quote A');
    expect(result).toContain('$200 lower monthly payment');
  });

  it('handles same quote winning both', () => {
    const result = generateExplanation(
      { winner: 'A', winnerValue: 2000, difference: 200 },
      { winner: 'A', winnerValue: 50000, difference: 5000 },
      { months: null, higherUpfrontQuote: 'B', higherPaymentQuote: 'B', upfrontDifference: 5000, monthlySavings: 200 }
    );

    expect(result).toContain('Quote A has both lower monthly payment');
    expect(result).toContain('$200 less');
    expect(result).toContain('$5,000 less');
  });

  it('generates tradeoff explanation with break-even', () => {
    const result = generateExplanation(
      { winner: 'A', winnerValue: 2000, difference: 500 },
      { winner: 'B', winnerValue: 50000, difference: 10000 },
      { months: 20, higherUpfrontQuote: 'A', higherPaymentQuote: 'B', upfrontDifference: 10000, monthlySavings: 500 }
    );

    expect(result).toContain('Quote A');
    expect(result).toContain('$10,000 higher upfront costs');
    expect(result).toContain('$500 lower monthly payment');
    expect(result).toContain('break even');
    expect(result).toContain('1 year and 8 months'); // 20 months formatted
  });

  it('formats years correctly in break-even', () => {
    const result = generateExplanation(
      { winner: 'A', winnerValue: 2000, difference: 100 },
      { winner: 'B', winnerValue: 50000, difference: 12000 },
      { months: 24, higherUpfrontQuote: 'A', higherPaymentQuote: 'B', upfrontDifference: 12000, monthlySavings: 100 }
    );

    expect(result).toContain('2 years');
  });

  it('formats years and months correctly', () => {
    const result = generateExplanation(
      { winner: 'A', winnerValue: 2000, difference: 100 },
      { winner: 'B', winnerValue: 50000, difference: 15000 },
      { months: 30, higherUpfrontQuote: 'A', higherPaymentQuote: 'B', upfrontDifference: 15000, monthlySavings: 100 }
    );

    expect(result).toContain('2 years and 6 months');
  });
});

describe('compareQuotes', () => {
  it('performs complete comparison analysis', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      rate: 0.065,
      loanAmount: 320000,
      downPayment: 80000,
      salesPrice: 400000,
      fees: [
        { id: '1', label: 'Origination', amount: 3000, category: 'closingCosts' },
      ],
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.07, // Higher rate
      loanAmount: 320000,
      downPayment: 80000,
      salesPrice: 400000,
      fees: [
        { id: '1', label: 'Origination', amount: 1000, category: 'closingCosts' },
      ],
    });

    const result = compareQuotes(quoteA, quoteB);

    // Quote A should have better payment (lower rate)
    expect(result.betterPayment.winner).toBe('A');

    // Quote B should have better cash-to-close (lower fees)
    expect(result.betterCashToClose.winner).toBe('B');

    // Break-even should be calculated
    expect(result.breakEven.months).toBeGreaterThan(0);

    // PITI values should be present
    expect(result.pitiA.piti).toBeGreaterThan(0);
    expect(result.pitiB.piti).toBeGreaterThan(0);

    // Cash-to-close values should be present
    expect(result.cashToCloseA).toBeGreaterThan(0);
    expect(result.cashToCloseB).toBeGreaterThan(0);

    // Explanation should be generated
    expect(result.explanation.length).toBeGreaterThan(0);
  });

  it('handles identical quotes', () => {
    const quoteA = createTestQuote({ id: 'quote-a', name: 'Quote A' });
    const quoteB = createTestQuote({ id: 'quote-b', name: 'Quote B' });

    const result = compareQuotes(quoteA, quoteB);

    expect(result.betterPayment.winner).toBe('tie');
    expect(result.betterCashToClose.winner).toBe('tie');
    expect(result.explanation).toContain('same');
  });

  it('handles buydown comparison', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      rate: 0.065,
      buydown: '2-1',
      loanAmount: 320000,
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.065,
      buydown: 'none',
      loanAmount: 320000,
    });

    const result = compareQuotes(quoteA, quoteB);

    // Quote A should have higher cash-to-close due to buydown subsidy
    expect(result.cashToCloseA).toBeGreaterThan(result.cashToCloseB);
    expect(result.betterCashToClose.winner).toBe('B');
  });

  it('includes P&I in PITI results', () => {
    const quoteA = createTestQuote({ id: 'quote-a', name: 'Quote A' });
    const quoteB = createTestQuote({ id: 'quote-b', name: 'Quote B' });

    const result = compareQuotes(quoteA, quoteB);

    expect(result.pitiA.pAndI).toBeGreaterThan(0);
    expect(result.pitiA.pAndI).toBeLessThan(result.pitiA.piti);
    expect(result.pitiB.pAndI).toBeGreaterThan(0);
    expect(result.pitiB.pAndI).toBeLessThan(result.pitiB.piti);
  });
});

describe('deterministic output', () => {
  it('produces consistent results for same input', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      rate: 0.065,
      loanAmount: 320000,
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.07,
      loanAmount: 320000,
    });

    const result1 = compareQuotes(quoteA, quoteB);
    const result2 = compareQuotes(quoteA, quoteB);

    expect(result1.betterPayment).toEqual(result2.betterPayment);
    expect(result1.betterCashToClose).toEqual(result2.betterCashToClose);
    expect(result1.breakEven).toEqual(result2.breakEven);
    expect(result1.explanation).toEqual(result2.explanation);
  });
});

describe('currency formatting', () => {
  it('formats differences without cents in explanation', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      rate: 0.065,
      loanAmount: 320000,
      fees: [{ id: '1', label: 'Fee', amount: 5000.50, category: 'closingCosts' }],
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.07,
      loanAmount: 320000,
    });

    const result = compareQuotes(quoteA, quoteB);

    // Explanation should use rounded currency without cents for readability
    expect(result.explanation).not.toMatch(/\.\d{2}/);
  });
});

describe('real-world scenarios', () => {
  it('compares typical 30-year conventional purchase scenarios', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      transactionType: 'purchase',
      program: 'conventional',
      rate: 0.0675,
      apr: 0.069,
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 400000,
      termYears: 30,
      buydown: 'none',
      hoaMonthly: 200,
      fees: [
        { id: '1', label: 'Origination', amount: 4000, category: 'closingCosts' },
        { id: '2', label: 'Title', amount: 2000, category: 'closingCosts' },
        { id: '3', label: 'Escrow', amount: 1500, category: 'prepaids' },
      ],
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      transactionType: 'purchase',
      program: 'conventional',
      rate: 0.0625, // Lower rate
      apr: 0.0645,
      salesPrice: 500000,
      downPayment: 100000,
      loanAmount: 400000,
      termYears: 30,
      buydown: 'none',
      hoaMonthly: 200,
      pointsPct: 0.01, // 1 point to buy down rate
      fees: [
        { id: '1', label: 'Origination', amount: 4000, category: 'closingCosts' },
        { id: '2', label: 'Title', amount: 2000, category: 'closingCosts' },
        { id: '3', label: 'Escrow', amount: 1500, category: 'prepaids' },
      ],
    });

    const result = compareQuotes(quoteA, quoteB);

    // Quote B should have better payment (lower rate)
    expect(result.betterPayment.winner).toBe('B');

    // Quote A should have better cash-to-close (no points)
    expect(result.betterCashToClose.winner).toBe('A');

    // Break-even should be reasonable
    expect(result.breakEven.months).toBeGreaterThan(0);
    expect(result.breakEven.months).toBeLessThan(120); // Within 10 years

    // Explanation should describe tradeoff
    expect(result.explanation).toContain('break even');
  });

  it('compares FHA vs Conventional scenarios', () => {
    const fhaQuote = createTestQuote({
      id: 'fha-quote',
      name: 'Quote A',
      program: 'fha',
      rate: 0.0625,
      salesPrice: 350000,
      downPayment: 12250, // 3.5% down
      loanAmount: 337750,
      fees: [
        { id: '1', label: 'Upfront MIP', amount: 5910.63, category: 'closingCosts' },
        { id: '2', label: 'Other fees', amount: 3000, category: 'closingCosts' },
      ],
    });

    const convQuote = createTestQuote({
      id: 'conv-quote',
      name: 'Quote B',
      program: 'conventional',
      rate: 0.0675, // Slightly higher rate
      salesPrice: 350000,
      downPayment: 17500, // 5% down
      loanAmount: 332500,
      fees: [
        { id: '1', label: 'PMI', amount: 1000, category: 'closingCosts' },
        { id: '2', label: 'Other fees', amount: 3000, category: 'closingCosts' },
      ],
    });

    const result = compareQuotes(fhaQuote, convQuote);

    // Both analyses should complete without error
    expect(result.pitiA.piti).toBeGreaterThan(0);
    expect(result.pitiB.piti).toBeGreaterThan(0);
    expect(result.explanation.length).toBeGreaterThan(0);
  });

  it('compares refinance scenarios', () => {
    const refiA = createTestQuote({
      id: 'refi-a',
      name: 'Quote A',
      transactionType: 'refinance',
      salesPrice: undefined,
      downPayment: undefined,
      loanAmount: 280000,
      rate: 0.055,
      fees: [
        { id: '1', label: 'Origination', amount: 2800, category: 'closingCosts' },
      ],
    });

    const refiB = createTestQuote({
      id: 'refi-b',
      name: 'Quote B',
      transactionType: 'refinance',
      salesPrice: undefined,
      downPayment: undefined,
      loanAmount: 280000,
      rate: 0.0525, // Lower rate
      pointsPct: 0.005, // 0.5 point
      fees: [
        { id: '1', label: 'Origination', amount: 2800, category: 'closingCosts' },
      ],
    });

    const result = compareQuotes(refiA, refiB);

    // Quote B should have better payment
    expect(result.betterPayment.winner).toBe('B');

    // Quote A should have better cash-to-close
    expect(result.betterCashToClose.winner).toBe('A');
  });

  it('handles 15-year term comparison', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      termYears: 15,
      rate: 0.055,
      loanAmount: 250000,
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      termYears: 30,
      rate: 0.0625,
      loanAmount: 250000,
    });

    const result = compareQuotes(quoteA, quoteB);

    // 30-year should have lower payment
    expect(result.betterPayment.winner).toBe('B');

    // Both should have same cash-to-close (same down payment, no fees)
    expect(result.cashToCloseA).toBe(result.cashToCloseB);
  });
});

describe('edge cases', () => {
  it('handles zero rate', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      rate: 0,
      loanAmount: 120000,
      termYears: 10,
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.05,
      loanAmount: 120000,
      termYears: 10,
    });

    const result = compareQuotes(quoteA, quoteB);

    // Zero rate should have lower payment
    expect(result.betterPayment.winner).toBe('A');
  });

  it('handles quotes with no fees', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      fees: [],
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      fees: [],
    });

    const result = compareQuotes(quoteA, quoteB);

    expect(result.cashToCloseA).toBeGreaterThan(0); // Still has down payment
    expect(result.cashToCloseB).toBeGreaterThan(0);
  });

  it('handles very small differences', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      rate: 0.065,
      loanAmount: 320000,
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.06501, // Very slightly different
      loanAmount: 320000,
    });

    const result = compareQuotes(quoteA, quoteB);

    // Should still determine winner correctly
    expect(result.betterPayment.winner).toBe('A');
  });

  it('handles large loan amounts', () => {
    const quoteA = createTestQuote({
      id: 'quote-a',
      name: 'Quote A',
      salesPrice: 2000000,
      downPayment: 400000,
      loanAmount: 1600000,
      rate: 0.07,
    });

    const quoteB = createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      salesPrice: 2000000,
      downPayment: 400000,
      loanAmount: 1600000,
      rate: 0.065,
    });

    const result = compareQuotes(quoteA, quoteB);

    expect(result.betterPayment.winner).toBe('B');
    expect(result.pitiA.piti).toBeGreaterThan(10000); // Large monthly payment
  });
});
