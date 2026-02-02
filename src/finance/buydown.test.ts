import { describe, it, expect } from 'vitest';
import {
  computeBuydownSchedule,
  effectiveMonthlyPaymentByMonth,
  effectiveRateByMonth,
  getBuydownDisplayPhases,
  type BuydownInput,
} from './buydown';
import { monthlyPayment } from './core';

// ============================================================================
// Test data and helpers
// ============================================================================

const standardInput: BuydownInput = {
  baseRate: 0.065, // 6.5%
  buydownType: 'none',
  termMonths: 360, // 30 years
  principal: 400000,
};

// ============================================================================
// computeBuydownSchedule tests
// ============================================================================

describe('computeBuydownSchedule', () => {
  describe('buydownType: none', () => {
    it('returns single phase at base rate', () => {
      const result = computeBuydownSchedule(standardInput);

      expect(result.phases).toHaveLength(1);
      expect(result.phases[0]).toEqual({
        startMonth: 1,
        endMonth: 360,
        effectiveRate: 0.065,
        payment: monthlyPayment(400000, 0.065, 360),
      });
      expect(result.totalSubsidy).toBe(0);
    });

    it('handles short term correctly', () => {
      const input: BuydownInput = {
        ...standardInput,
        termMonths: 180, // 15 years
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases).toHaveLength(1);
      expect(result.phases[0].endMonth).toBe(180);
      expect(result.totalSubsidy).toBe(0);
    });
  });

  describe('buydownType: 1-0', () => {
    it('produces correct phase count and rate offsets', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      // Should have 2 phases: year 1 at reduced rate, years 2+ at base
      expect(result.phases).toHaveLength(2);
    });

    it('reduces rate by 1% in year 1', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases[0].effectiveRate).toBe(0.055); // 6.5% - 1% = 5.5%
      expect(result.phases[0].startMonth).toBe(1);
      expect(result.phases[0].endMonth).toBe(12);
    });

    it('returns to base rate in year 2+', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases[1].effectiveRate).toBe(0.065);
      expect(result.phases[1].startMonth).toBe(13);
      expect(result.phases[1].endMonth).toBe(360);
    });

    it('calculates positive total subsidy', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      expect(result.totalSubsidy).toBeGreaterThan(0);
    });

    it('first-year payment matches monthlyPayment with reduced rate', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);
      const expectedPayment = monthlyPayment(400000, 0.055, 360);

      expect(result.phases[0].payment).toBe(expectedPayment);
    });
  });

  describe('buydownType: 1-1', () => {
    it('produces correct phase count (3 phases)', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-1',
      };
      const result = computeBuydownSchedule(input);

      // Year 1 at -1%, Year 2 at -1%, Years 3+ at base
      expect(result.phases).toHaveLength(3);
    });

    it('maintains 1% reduction for first 2 years', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-1',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases[0].effectiveRate).toBe(0.055);
      expect(result.phases[1].effectiveRate).toBe(0.055);
      expect(result.phases[2].effectiveRate).toBe(0.065);
    });

    it('has correct month ranges', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-1',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases[0].startMonth).toBe(1);
      expect(result.phases[0].endMonth).toBe(12);
      expect(result.phases[1].startMonth).toBe(13);
      expect(result.phases[1].endMonth).toBe(24);
      expect(result.phases[2].startMonth).toBe(25);
      expect(result.phases[2].endMonth).toBe(360);
    });
  });

  describe('buydownType: 2-1', () => {
    it('produces correct phase count (3 phases)', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '2-1',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases).toHaveLength(3);
    });

    it('applies decreasing rate reduction', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '2-1',
      };
      const result = computeBuydownSchedule(input);

      // Year 1: 6.5% - 2% = 4.5%
      expect(result.phases[0].effectiveRate).toBe(0.045);
      // Year 2: 6.5% - 1% = 5.5%
      expect(result.phases[1].effectiveRate).toBe(0.055);
      // Years 3+: base rate
      expect(result.phases[2].effectiveRate).toBe(0.065);
    });

    it('has larger subsidy than 1-0', () => {
      const input10: BuydownInput = { ...standardInput, buydownType: '1-0' };
      const input21: BuydownInput = { ...standardInput, buydownType: '2-1' };

      const result10 = computeBuydownSchedule(input10);
      const result21 = computeBuydownSchedule(input21);

      expect(result21.totalSubsidy).toBeGreaterThan(result10.totalSubsidy);
    });
  });

  describe('buydownType: 3-2-1', () => {
    it('produces correct phase count (4 phases)', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '3-2-1',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases).toHaveLength(4);
    });

    it('applies correct rate reductions for each year', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '3-2-1',
      };
      const result = computeBuydownSchedule(input);

      // Year 1: 6.5% - 3% = 3.5%
      expect(result.phases[0].effectiveRate).toBe(0.035);
      // Year 2: 6.5% - 2% = 4.5%
      expect(result.phases[1].effectiveRate).toBe(0.045);
      // Year 3: 6.5% - 1% = 5.5%
      expect(result.phases[2].effectiveRate).toBe(0.055);
      // Years 4+: base rate
      expect(result.phases[3].effectiveRate).toBe(0.065);
    });

    it('has correct month ranges for all phases', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '3-2-1',
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases[0]).toMatchObject({ startMonth: 1, endMonth: 12 });
      expect(result.phases[1]).toMatchObject({ startMonth: 13, endMonth: 24 });
      expect(result.phases[2]).toMatchObject({ startMonth: 25, endMonth: 36 });
      expect(result.phases[3]).toMatchObject({ startMonth: 37, endMonth: 360 });
    });

    it('has largest subsidy among all buydown types', () => {
      const results = ['1-0', '1-1', '2-1', '3-2-1'].map((type) =>
        computeBuydownSchedule({
          ...standardInput,
          buydownType: type as BuydownInput['buydownType'],
        })
      );

      // 3-2-1 should have the largest subsidy
      const subsidies = results.map((r) => r.totalSubsidy);
      const maxSubsidy = Math.max(...subsidies);
      expect(results[3].totalSubsidy).toBe(maxSubsidy);
    });
  });

  describe('subsidy calculations', () => {
    it('subsidy increases with deeper buydowns', () => {
      const buydownTypes = ['1-0', '2-1', '3-2-1'] as const;
      const subsidies = buydownTypes.map(
        (type) =>
          computeBuydownSchedule({ ...standardInput, buydownType: type })
            .totalSubsidy
      );

      // Each subsequent buydown should have higher subsidy
      expect(subsidies[1]).toBeGreaterThan(subsidies[0]);
      expect(subsidies[2]).toBeGreaterThan(subsidies[1]);
    });

    it('calculates reasonable subsidy amounts', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '2-1',
      };
      const result = computeBuydownSchedule(input);

      // For a $400k loan with 2-1 buydown, subsidy should be several thousand
      expect(result.totalSubsidy).toBeGreaterThan(5000);
      expect(result.totalSubsidy).toBeLessThan(50000);
    });

    it('subsidy equals sum of payment differences', () => {
      const input: BuydownInput = {
        ...standardInput,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      const basePayment = monthlyPayment(400000, 0.065, 360);
      const reducedPayment = monthlyPayment(400000, 0.055, 360);
      const expectedSubsidy = (basePayment - reducedPayment) * 12;

      // Allow small rounding difference
      expect(Math.abs(result.totalSubsidy - expectedSubsidy)).toBeLessThan(1);
    });
  });

  describe('edge cases', () => {
    it('handles zero rate gracefully', () => {
      const input: BuydownInput = {
        ...standardInput,
        baseRate: 0,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      // Rate should floor at 0
      expect(result.phases[0].effectiveRate).toBe(0);
      expect(result.totalSubsidy).toBe(0);
    });

    it('handles low rate that would go negative', () => {
      const input: BuydownInput = {
        ...standardInput,
        baseRate: 0.02, // 2%
        buydownType: '3-2-1', // Would try to reduce by 3%
      };
      const result = computeBuydownSchedule(input);

      // Rate should floor at 0 for year 1
      expect(result.phases[0].effectiveRate).toBe(0);
    });

    it('handles term shorter than buydown period', () => {
      const input: BuydownInput = {
        ...standardInput,
        termMonths: 18, // Only 1.5 years
        buydownType: '3-2-1',
      };
      const result = computeBuydownSchedule(input);

      // Should only have phases that fit within term
      expect(result.phases.length).toBe(2);
      expect(result.phases[0].endMonth).toBe(12);
      expect(result.phases[1].endMonth).toBe(18);
    });

    it('handles term equal to one year with 1-0 buydown', () => {
      const input: BuydownInput = {
        ...standardInput,
        termMonths: 12,
        buydownType: '1-0',
      };
      const result = computeBuydownSchedule(input);

      // Only one phase (the buydown year)
      expect(result.phases).toHaveLength(1);
      expect(result.phases[0].effectiveRate).toBe(0.055);
    });

    it('handles small principal amounts', () => {
      const input: BuydownInput = {
        baseRate: 0.065,
        buydownType: '2-1',
        termMonths: 360,
        principal: 50000,
      };
      const result = computeBuydownSchedule(input);

      expect(result.phases).toHaveLength(3);
      expect(result.totalSubsidy).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// effectiveMonthlyPaymentByMonth tests
// ============================================================================

describe('effectiveMonthlyPaymentByMonth', () => {
  it('returns correct payment for each phase', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '2-1',
    };
    const getPayment = effectiveMonthlyPaymentByMonth(input);
    const schedule = computeBuydownSchedule(input);

    // Month 1 (year 1 reduced rate)
    expect(getPayment(1)).toBe(schedule.phases[0].payment);

    // Month 12 (last month of year 1)
    expect(getPayment(12)).toBe(schedule.phases[0].payment);

    // Month 13 (first month of year 2)
    expect(getPayment(13)).toBe(schedule.phases[1].payment);

    // Month 24 (last month of year 2)
    expect(getPayment(24)).toBe(schedule.phases[1].payment);

    // Month 25 (first month of base rate period)
    expect(getPayment(25)).toBe(schedule.phases[2].payment);
  });

  it('returns 0 for invalid months', () => {
    const getPayment = effectiveMonthlyPaymentByMonth(standardInput);

    expect(getPayment(0)).toBe(0);
    expect(getPayment(-1)).toBe(0);
    expect(getPayment(361)).toBe(0);
  });

  it('returns consistent payment for no buydown', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: 'none',
    };
    const getPayment = effectiveMonthlyPaymentByMonth(input);
    const basePayment = monthlyPayment(400000, 0.065, 360);

    // All months should have same payment
    expect(getPayment(1)).toBe(basePayment);
    expect(getPayment(100)).toBe(basePayment);
    expect(getPayment(360)).toBe(basePayment);
  });

  it('payment increases as buydown phases progress', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '3-2-1',
    };
    const getPayment = effectiveMonthlyPaymentByMonth(input);

    const year1Payment = getPayment(6);
    const year2Payment = getPayment(18);
    const year3Payment = getPayment(30);
    const year4Payment = getPayment(42);

    expect(year2Payment).toBeGreaterThan(year1Payment);
    expect(year3Payment).toBeGreaterThan(year2Payment);
    expect(year4Payment).toBeGreaterThan(year3Payment);
  });
});

// ============================================================================
// effectiveRateByMonth tests
// ============================================================================

describe('effectiveRateByMonth', () => {
  it('returns correct rate for each phase', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '2-1',
    };

    expect(effectiveRateByMonth(input, 1)).toBe(0.045); // Year 1
    expect(effectiveRateByMonth(input, 12)).toBe(0.045);
    expect(effectiveRateByMonth(input, 13)).toBe(0.055); // Year 2
    expect(effectiveRateByMonth(input, 24)).toBe(0.055);
    expect(effectiveRateByMonth(input, 25)).toBe(0.065); // Years 3+
    expect(effectiveRateByMonth(input, 360)).toBe(0.065);
  });

  it('returns base rate for invalid months', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '2-1',
    };

    expect(effectiveRateByMonth(input, 0)).toBe(0.065);
    expect(effectiveRateByMonth(input, -1)).toBe(0.065);
    expect(effectiveRateByMonth(input, 361)).toBe(0.065);
  });

  it('returns base rate for all months with no buydown', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: 'none',
    };

    expect(effectiveRateByMonth(input, 1)).toBe(0.065);
    expect(effectiveRateByMonth(input, 180)).toBe(0.065);
    expect(effectiveRateByMonth(input, 360)).toBe(0.065);
  });
});

// ============================================================================
// getBuydownDisplayPhases tests
// ============================================================================

describe('getBuydownDisplayPhases', () => {
  it('returns simplified display format', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '2-1',
    };
    const display = getBuydownDisplayPhases(input);

    expect(display).toHaveLength(3);
    expect(display[0]).toHaveProperty('years');
    expect(display[0]).toHaveProperty('rate');
    expect(display[0]).toHaveProperty('payment');
  });

  it('formats year labels correctly for 2-1 buydown', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '2-1',
    };
    const display = getBuydownDisplayPhases(input);

    expect(display[0].years).toBe('Year 1');
    expect(display[1].years).toBe('Year 2');
    expect(display[2].years).toBe('Years 3+');
  });

  it('formats year labels correctly for 3-2-1 buydown', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: '3-2-1',
    };
    const display = getBuydownDisplayPhases(input);

    expect(display[0].years).toBe('Year 1');
    expect(display[1].years).toBe('Year 2');
    expect(display[2].years).toBe('Year 3');
    expect(display[3].years).toBe('Years 4+');
  });

  it('returns single entry for no buydown', () => {
    const input: BuydownInput = {
      ...standardInput,
      buydownType: 'none',
    };
    const display = getBuydownDisplayPhases(input);

    expect(display).toHaveLength(1);
    expect(display[0].rate).toBe(0.065);
  });
});

// ============================================================================
// Real-world scenario tests
// ============================================================================

describe('real-world scenarios', () => {
  it('calculates expected values for typical $400k 30-year with 2-1 buydown', () => {
    const input: BuydownInput = {
      baseRate: 0.065,
      buydownType: '2-1',
      termMonths: 360,
      principal: 400000,
    };
    const result = computeBuydownSchedule(input);

    // Year 1: 4.5% rate
    const year1Payment = monthlyPayment(400000, 0.045, 360);
    expect(result.phases[0].payment).toBe(year1Payment);

    // Year 2: 5.5% rate
    const year2Payment = monthlyPayment(400000, 0.055, 360);
    expect(result.phases[1].payment).toBe(year2Payment);

    // Years 3+: 6.5% rate
    const basePayment = monthlyPayment(400000, 0.065, 360);
    expect(result.phases[2].payment).toBe(basePayment);

    // Verify subsidy makes sense
    // Year 1 savings: (base - year1) * 12
    // Year 2 savings: (base - year2) * 12
    const expectedSubsidy =
      (basePayment - year1Payment) * 12 + (basePayment - year2Payment) * 12;
    expect(Math.abs(result.totalSubsidy - expectedSubsidy)).toBeLessThan(1);
  });

  it('handles 15-year term with 3-2-1 buydown', () => {
    const input: BuydownInput = {
      baseRate: 0.06,
      buydownType: '3-2-1',
      termMonths: 180, // 15 years
      principal: 300000,
    };
    const result = computeBuydownSchedule(input);

    // Should have 4 phases
    expect(result.phases).toHaveLength(4);

    // All phases should fit within 180 months
    result.phases.forEach((phase) => {
      expect(phase.startMonth).toBeGreaterThanOrEqual(1);
      expect(phase.endMonth).toBeLessThanOrEqual(180);
    });
  });

  it('produces consistent results across multiple calls', () => {
    const input: BuydownInput = {
      baseRate: 0.07,
      buydownType: '2-1',
      termMonths: 360,
      principal: 500000,
    };

    const result1 = computeBuydownSchedule(input);
    const result2 = computeBuydownSchedule(input);

    expect(result1.totalSubsidy).toBe(result2.totalSubsidy);
    expect(result1.phases).toEqual(result2.phases);
  });
});
