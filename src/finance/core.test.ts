import { describe, it, expect } from 'vitest';
import {
  toCents,
  fromCents,
  roundTo,
  roundToCents,
  monthlyPayment,
  amortizationSchedule,
  approximateAPR,
  piti,
  ltv,
  pointsCost,
  calculateLoanAmount,
  downPaymentPct,
} from './core';

// ============================================================================
// Number helper tests
// ============================================================================

describe('toCents', () => {
  it('converts dollars to cents', () => {
    expect(toCents(100)).toBe(10000);
    expect(toCents(1.23)).toBe(123);
    expect(toCents(0)).toBe(0);
  });

  it('handles rounding correctly', () => {
    expect(toCents(1.234)).toBe(123);
    expect(toCents(1.235)).toBe(124);
    expect(toCents(1.999)).toBe(200);
  });

  it('handles negative values', () => {
    expect(toCents(-1.23)).toBe(-123);
  });
});

describe('fromCents', () => {
  it('converts cents to dollars', () => {
    expect(fromCents(10000)).toBe(100);
    expect(fromCents(123)).toBe(1.23);
    expect(fromCents(0)).toBe(0);
  });

  it('handles negative values', () => {
    expect(fromCents(-123)).toBe(-1.23);
  });
});

describe('roundTo', () => {
  it('rounds to specified decimal places', () => {
    expect(roundTo(1.23456, 2)).toBe(1.23);
    expect(roundTo(1.23456, 3)).toBe(1.235);
    expect(roundTo(1.23456, 0)).toBe(1);
  });

  it('handles edge cases', () => {
    expect(roundTo(1.5, 0)).toBe(2);
    expect(roundTo(2.5, 0)).toBe(3);
    expect(roundTo(0, 2)).toBe(0);
  });
});

describe('roundToCents', () => {
  it('rounds to 2 decimal places', () => {
    expect(roundToCents(1.234)).toBe(1.23);
    expect(roundToCents(1.235)).toBe(1.24);
    expect(roundToCents(1.999)).toBe(2);
  });
});

// ============================================================================
// Monthly payment tests
// ============================================================================

describe('monthlyPayment', () => {
  it('calculates correct payment for standard 30-year mortgage', () => {
    // $400,000 loan at 6.5% for 30 years
    // Expected P&I ≈ $2,528.27
    const payment = monthlyPayment(400000, 0.065, 360);
    expect(payment).toBeCloseTo(2528.27, 2);
  });

  it('calculates correct payment for 15-year mortgage', () => {
    // $300,000 loan at 6.0% for 15 years
    const payment = monthlyPayment(300000, 0.06, 180);
    expect(payment).toBeCloseTo(2531.57, 2);
  });

  it('calculates correct payment for 10-year mortgage', () => {
    // $200,000 loan at 5.5% for 10 years
    const payment = monthlyPayment(200000, 0.055, 120);
    expect(payment).toBeCloseTo(2170.53, 2);
  });

  it('handles zero interest rate', () => {
    const payment = monthlyPayment(120000, 0, 360);
    expect(payment).toBeCloseTo(333.33, 2);
  });

  it('handles very low interest rate', () => {
    const payment = monthlyPayment(100000, 0.001, 360);
    expect(payment).toBeGreaterThan(277);
    expect(payment).toBeLessThan(285);
  });

  it('handles high interest rate', () => {
    // $100,000 at 20% for 30 years
    const payment = monthlyPayment(100000, 0.20, 360);
    expect(payment).toBeCloseTo(1671.02, 2);
  });

  it('returns 0 for zero principal', () => {
    expect(monthlyPayment(0, 0.065, 360)).toBe(0);
  });

  it('returns 0 for zero term', () => {
    expect(monthlyPayment(100000, 0.065, 0)).toBe(0);
  });

  it('returns 0 for negative principal', () => {
    expect(monthlyPayment(-100000, 0.065, 360)).toBe(0);
  });

  it('handles short term correctly', () => {
    // $12,000 at 6% for 12 months
    const payment = monthlyPayment(12000, 0.06, 12);
    expect(payment).toBeCloseTo(1032.80, 2);
  });
});

// ============================================================================
// Amortization schedule tests
// ============================================================================

describe('amortizationSchedule', () => {
  it('generates correct schedule length', () => {
    const schedule = amortizationSchedule(100000, 0.06, 360);
    expect(schedule).toHaveLength(60); // Default max rows
  });

  it('respects maxRows parameter', () => {
    const schedule = amortizationSchedule(100000, 0.06, 360, 12);
    expect(schedule).toHaveLength(12);
  });

  it('generates full schedule for short term', () => {
    const schedule = amortizationSchedule(100000, 0.06, 24);
    expect(schedule).toHaveLength(24);
  });

  it('has correct structure for each row', () => {
    const schedule = amortizationSchedule(100000, 0.06, 360, 1);
    expect(schedule[0]).toHaveProperty('month', 1);
    expect(schedule[0]).toHaveProperty('interest');
    expect(schedule[0]).toHaveProperty('principal');
    expect(schedule[0]).toHaveProperty('balance');
  });

  it('first payment has correct interest portion', () => {
    // $100,000 at 6% -> first month interest = 100000 * 0.06 / 12 = $500
    const schedule = amortizationSchedule(100000, 0.06, 360, 1);
    expect(schedule[0].interest).toBeCloseTo(500, 2);
  });

  it('balance decreases over time', () => {
    const schedule = amortizationSchedule(100000, 0.06, 360, 12);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].balance).toBeLessThan(schedule[i - 1].balance);
    }
  });

  it('principal increases while interest decreases over time', () => {
    const schedule = amortizationSchedule(100000, 0.06, 360, 12);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].principal).toBeGreaterThanOrEqual(schedule[i - 1].principal);
      expect(schedule[i].interest).toBeLessThanOrEqual(schedule[i - 1].interest);
    }
  });

  it('returns empty array for invalid inputs', () => {
    expect(amortizationSchedule(0, 0.06, 360)).toEqual([]);
    expect(amortizationSchedule(100000, 0.06, 0)).toEqual([]);
    expect(amortizationSchedule(-100000, 0.06, 360)).toEqual([]);
  });

  it('handles zero interest rate', () => {
    const schedule = amortizationSchedule(12000, 0, 12, 12);
    expect(schedule).toHaveLength(12);
    expect(schedule[0].interest).toBe(0);
    expect(schedule[0].principal).toBe(1000);
  });

  it('sum of principal payments approximately equals loan amount', () => {
    const principal = 100000;
    const schedule = amortizationSchedule(principal, 0.06, 60, 60);
    const totalPrincipal = schedule.reduce((sum, row) => sum + row.principal, 0);
    expect(totalPrincipal).toBeCloseTo(principal, -1); // Within $10
  });
});

// ============================================================================
// APR approximation tests
// ============================================================================

describe('approximateAPR', () => {
  it('returns note rate when fees are zero', () => {
    const apr = approximateAPR(0.065, 0, 360, 400000);
    expect(apr).toBe(0.065);
  });

  it('returns note rate when fees are negative', () => {
    const apr = approximateAPR(0.065, -1000, 360, 400000);
    expect(apr).toBe(0.065);
  });

  it('APR is higher than note rate with positive fees', () => {
    const apr = approximateAPR(0.065, 5000, 360, 400000);
    expect(apr).toBeGreaterThan(0.065);
  });

  it('APR increases with higher fees', () => {
    const apr1 = approximateAPR(0.065, 2000, 360, 400000);
    const apr2 = approximateAPR(0.065, 5000, 360, 400000);
    const apr3 = approximateAPR(0.065, 10000, 360, 400000);
    expect(apr2).toBeGreaterThan(apr1);
    expect(apr3).toBeGreaterThan(apr2);
  });

  it('APR difference is larger for shorter terms', () => {
    const fees = 5000;
    const loanAmount = 200000;

    const apr30 = approximateAPR(0.06, fees, 360, loanAmount);
    const apr15 = approximateAPR(0.06, fees, 180, loanAmount);

    // Same fees spread over fewer months = higher effective APR difference
    expect(apr15 - 0.06).toBeGreaterThan(apr30 - 0.06);
  });

  it('calculates reasonable APR for typical scenario', () => {
    // $400k loan, 6.5% rate, $8,000 in fees, 30-year term
    const apr = approximateAPR(0.065, 8000, 360, 400000);
    // APR should be slightly higher than note rate
    expect(apr).toBeGreaterThan(0.065);
    expect(apr).toBeLessThan(0.07);
  });

  it('handles edge case with very small loan', () => {
    const apr = approximateAPR(0.06, 100, 60, 5000);
    expect(apr).toBeGreaterThan(0.06);
  });

  it('returns note rate for invalid inputs', () => {
    expect(approximateAPR(0.065, 1000, 360, 0)).toBe(0.065);
    expect(approximateAPR(0.065, 1000, 0, 400000)).toBe(0.065);
  });
});

// ============================================================================
// PITI tests
// ============================================================================

describe('piti', () => {
  it('calculates total monthly payment', () => {
    const result = piti({
      pAndI: 2000,
      monthlyTax: 300,
      monthlyInsurance: 100,
      hoaMonthly: 50,
    });
    expect(result).toBe(2450);
  });

  it('handles missing HOA', () => {
    const result = piti({
      pAndI: 2000,
      monthlyTax: 300,
      monthlyInsurance: 100,
    });
    expect(result).toBe(2400);
  });

  it('handles zero HOA explicitly', () => {
    const result = piti({
      pAndI: 2000,
      monthlyTax: 300,
      monthlyInsurance: 100,
      hoaMonthly: 0,
    });
    expect(result).toBe(2400);
  });

  it('rounds to cents', () => {
    const result = piti({
      pAndI: 1234.567,
      monthlyTax: 234.567,
      monthlyInsurance: 123.456,
    });
    expect(result).toBe(1592.59);
  });
});

// ============================================================================
// LTV tests
// ============================================================================

describe('ltv', () => {
  it('calculates correct LTV ratio', () => {
    // $400k loan on $500k property = 80% LTV
    expect(ltv(400000, 500000)).toBe(0.8);
  });

  it('handles 100% LTV', () => {
    expect(ltv(500000, 500000)).toBe(1);
  });

  it('handles high LTV', () => {
    expect(ltv(475000, 500000)).toBe(0.95);
  });

  it('handles low LTV', () => {
    expect(ltv(250000, 500000)).toBe(0.5);
  });

  it('rounds to 4 decimal places', () => {
    expect(ltv(333333, 500000)).toBe(0.6667);
  });

  it('returns 0 for zero property value', () => {
    expect(ltv(400000, 0)).toBe(0);
  });

  it('returns 0 for negative property value', () => {
    expect(ltv(400000, -500000)).toBe(0);
  });
});

// ============================================================================
// Points cost tests
// ============================================================================

describe('pointsCost', () => {
  it('calculates 1 point correctly', () => {
    // 1 point on $400k = $4,000
    expect(pointsCost(400000, 0.01)).toBe(4000);
  });

  it('calculates 2 points correctly', () => {
    expect(pointsCost(400000, 0.02)).toBe(8000);
  });

  it('calculates fractional points', () => {
    expect(pointsCost(400000, 0.0125)).toBe(5000);
  });

  it('returns 0 for zero loan amount', () => {
    expect(pointsCost(0, 0.01)).toBe(0);
  });

  it('returns 0 for zero points', () => {
    expect(pointsCost(400000, 0)).toBe(0);
  });

  it('returns 0 for negative values', () => {
    expect(pointsCost(-400000, 0.01)).toBe(0);
    expect(pointsCost(400000, -0.01)).toBe(0);
  });

  it('rounds to cents', () => {
    expect(pointsCost(333333, 0.01)).toBe(3333.33);
  });
});

// ============================================================================
// Calculate loan amount tests
// ============================================================================

describe('calculateLoanAmount', () => {
  it('calculates loan amount correctly', () => {
    // $500k sales price - $100k down = $400k loan
    expect(calculateLoanAmount(500000, 100000)).toBe(400000);
  });

  it('handles zero down payment', () => {
    expect(calculateLoanAmount(500000, 0)).toBe(500000);
  });

  it('returns 0 for zero sales price', () => {
    expect(calculateLoanAmount(0, 100000)).toBe(0);
  });

  it('caps at zero for down payment exceeding sales price', () => {
    expect(calculateLoanAmount(100000, 150000)).toBe(0);
  });

  it('rounds to cents', () => {
    expect(calculateLoanAmount(333333.33, 100000)).toBe(233333.33);
  });
});

// ============================================================================
// Down payment percentage tests
// ============================================================================

describe('downPaymentPct', () => {
  it('calculates 20% down correctly', () => {
    expect(downPaymentPct(100000, 500000)).toBe(0.2);
  });

  it('calculates 5% down correctly', () => {
    expect(downPaymentPct(25000, 500000)).toBe(0.05);
  });

  it('calculates 100% down correctly', () => {
    expect(downPaymentPct(500000, 500000)).toBe(1);
  });

  it('returns 0 for zero sales price', () => {
    expect(downPaymentPct(100000, 0)).toBe(0);
  });

  it('rounds to 4 decimal places', () => {
    expect(downPaymentPct(166666, 500000)).toBe(0.3333);
  });
});

// ============================================================================
// Integration / Real-world scenario tests
// ============================================================================

describe('Real-world mortgage scenarios', () => {
  it('calculates complete purchase scenario', () => {
    const salesPrice = 450000;
    const downPayment = 90000; // 20% down
    const loanAmount = calculateLoanAmount(salesPrice, downPayment);
    const rate = 0.0675; // 6.75%
    const termMonths = 360;

    expect(loanAmount).toBe(360000);
    expect(ltv(loanAmount, salesPrice)).toBe(0.8);

    const payment = monthlyPayment(loanAmount, rate, termMonths);
    expect(payment).toBeCloseTo(2334.95, 1);

    const totalPiti = piti({
      pAndI: payment,
      monthlyTax: 375, // ~1% annual / 12
      monthlyInsurance: 150,
      hoaMonthly: 0,
    });
    expect(totalPiti).toBeCloseTo(2859.95, 1);

    const points = pointsCost(loanAmount, 0.01);
    expect(points).toBe(3600);
  });

  it('calculates FHA scenario with high LTV', () => {
    const salesPrice = 300000;
    const downPayment = 10500; // 3.5% down (FHA minimum)
    const loanAmount = calculateLoanAmount(salesPrice, downPayment);

    expect(loanAmount).toBe(289500);
    expect(ltv(loanAmount, salesPrice)).toBeCloseTo(0.965, 3);

    const payment = monthlyPayment(loanAmount, 0.065, 360);
    expect(payment).toBeCloseTo(1829.84, 1);
  });

  it('compares 15-year vs 30-year mortgage', () => {
    const loanAmount = 350000;
    const rate = 0.0625;

    const payment30 = monthlyPayment(loanAmount, rate, 360);
    const payment15 = monthlyPayment(loanAmount, rate, 180);

    expect(payment15).toBeGreaterThan(payment30);

    // 15-year is typically about 40-50% higher monthly
    const ratio = payment15 / payment30;
    expect(ratio).toBeGreaterThan(1.35);
    expect(ratio).toBeLessThan(1.55);

    // Total interest is much lower for 15-year
    const totalPaid30 = payment30 * 360;
    const totalPaid15 = payment15 * 180;
    const interest30 = totalPaid30 - loanAmount;
    const interest15 = totalPaid15 - loanAmount;

    expect(interest15).toBeLessThan(interest30 * 0.5);
  });
});
