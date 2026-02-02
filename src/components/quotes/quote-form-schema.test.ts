import { describe, it, expect } from 'vitest';
import {
  quoteFormSchema,
  getDefaultFormValues,
  formValuesToDomainQuote,
  domainQuoteToFormValues,
  transactionTypeLabels,
  loanProgramLabels,
  buydownLabels,
  type QuoteFormValues,
} from './quote-form-schema';
import type { Quote } from '../../domain/types';

describe('quoteFormSchema', () => {
  describe('valid data', () => {
    it('accepts valid purchase quote', () => {
      const data: QuoteFormValues = {
        id: 'test-id',
        name: 'Quote A',
        transactionType: 'purchase',
        program: 'conventional',
        termYears: 30,
        fixed: true,
        rate: 6.5,
        apr: 6.7,
        salesPrice: 400000,
        downPayment: 80000,
        loanAmount: 320000,
        overrideLoanAmount: false,
        pointsPct: 0.5,
        buydown: 'none',
        hoaMonthly: 200,
        debtPayoff: undefined,
        sellerConcessionsRequested: 5000,
      };

      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('accepts valid refinance quote', () => {
      const data: QuoteFormValues = {
        id: 'test-id',
        name: 'Quote B',
        transactionType: 'refinance',
        program: 'fha',
        termYears: 15,
        fixed: false,
        rate: 5.5,
        apr: 5.8,
        salesPrice: undefined,
        downPayment: undefined,
        loanAmount: 250000,
        overrideLoanAmount: true,
        pointsPct: 1,
        buydown: '2-1',
        hoaMonthly: undefined,
        debtPayoff: 10000,
        sellerConcessionsRequested: undefined,
      };

      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('accepts all loan programs', () => {
      const programs = ['conventional', 'fha', 'va', 'usda'] as const;

      for (const program of programs) {
        const data = { ...getDefaultFormValues('Quote A'), program };
        const result = quoteFormSchema.safeParse(data);
        expect(result.success).toBe(true);
      }
    });

    it('accepts all term years', () => {
      const terms = [10, 15, 20, 25, 30] as const;

      for (const termYears of terms) {
        const data = { ...getDefaultFormValues('Quote A'), termYears };
        const result = quoteFormSchema.safeParse(data);
        expect(result.success).toBe(true);
      }
    });

    it('accepts all buydown types', () => {
      const buydowns = ['none', '1-0', '1-1', '2-1', '3-2-1'] as const;

      for (const buydown of buydowns) {
        const data = { ...getDefaultFormValues('Quote A'), buydown };
        const result = quoteFormSchema.safeParse(data);
        expect(result.success).toBe(true);
      }
    });
  });

  describe('invalid data', () => {
    it('rejects negative rate', () => {
      const data = { ...getDefaultFormValues('Quote A'), rate: -1 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects rate over 25%', () => {
      const data = { ...getDefaultFormValues('Quote A'), rate: 26 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects negative APR', () => {
      const data = { ...getDefaultFormValues('Quote A'), apr: -0.5 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects APR over 30%', () => {
      const data = { ...getDefaultFormValues('Quote A'), apr: 31 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects term years below minimum', () => {
      const data = { ...getDefaultFormValues('Quote A'), termYears: 5 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects term years above maximum', () => {
      const data = { ...getDefaultFormValues('Quote A'), termYears: 40 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects non-integer term years', () => {
      const data = { ...getDefaultFormValues('Quote A'), termYears: 15.5 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects negative loan amount', () => {
      const data = { ...getDefaultFormValues('Quote A'), loanAmount: -50000 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects negative points', () => {
      const data = { ...getDefaultFormValues('Quote A'), pointsPct: -0.5 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects points over 10%', () => {
      const data = { ...getDefaultFormValues('Quote A'), pointsPct: 11 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects invalid quote name', () => {
      const data = { ...getDefaultFormValues('Quote A'), name: 'Quote C' as 'Quote A' };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });

    it('rejects invalid transaction type', () => {
      const data = {
        ...getDefaultFormValues('Quote A'),
        transactionType: 'invalid' as 'purchase',
      };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('accepts zero rate', () => {
      const data = { ...getDefaultFormValues('Quote A'), rate: 0, apr: 0 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('accepts maximum valid rate', () => {
      const data = { ...getDefaultFormValues('Quote A'), rate: 25 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('accepts zero loan amount', () => {
      const data = { ...getDefaultFormValues('Quote A'), loanAmount: 0 };
      const result = quoteFormSchema.safeParse(data);
      expect(result.success).toBe(true);
    });

    it('rejects string numbers (requires actual number types)', () => {
      const data = {
        ...getDefaultFormValues('Quote A'),
        rate: '7.5' as unknown as number,
        loanAmount: '350000' as unknown as number,
      };
      const result = quoteFormSchema.safeParse(data);
      // Schema expects number types, not strings - form handles conversion
      expect(result.success).toBe(false);
    });
  });
});

describe('formValuesToDomainQuote', () => {
  it('converts form values to domain quote', () => {
    const formValues = getDefaultFormValues('Quote A');
    const quote = formValuesToDomainQuote(formValues);

    expect(quote.id).toBe(formValues.id);
    expect(quote.name).toBe('Quote A');
    expect(quote.transactionType).toBe('purchase');
    expect(quote.program).toBe('conventional');
    expect(quote.termYears).toBe(30);
    expect(quote.fixed).toBe(true);
    // Rate should be converted from percentage to decimal
    expect(quote.rate).toBeCloseTo(0.065);
    expect(quote.apr).toBeCloseTo(0.067);
    expect(quote.salesPrice).toBe(400000);
    expect(quote.downPayment).toBe(80000);
    expect(quote.loanAmount).toBe(320000);
    expect(quote.overrideLoanAmount).toBe(false);
    expect(quote.buydown).toBe('none');
    expect(quote.fees).toEqual([]);
  });

  it('converts points percentage correctly', () => {
    const formValues = { ...getDefaultFormValues('Quote A'), pointsPct: 1.5 };
    const quote = formValuesToDomainQuote(formValues);
    expect(quote.pointsPct).toBeCloseTo(0.015);
  });

  it('converts seller concessions correctly', () => {
    const formValues = {
      ...getDefaultFormValues('Quote A'),
      sellerConcessionsRequested: 5000,
    };
    const quote = formValuesToDomainQuote(formValues);
    expect(quote.sellerConcessions).toEqual({ requested: 5000 });
  });

  it('handles undefined optional fields', () => {
    const formValues = getDefaultFormValues('Quote A');
    formValues.hoaMonthly = undefined;
    formValues.debtPayoff = undefined;
    formValues.sellerConcessionsRequested = undefined;

    const quote = formValuesToDomainQuote(formValues);
    expect(quote.hoaMonthly).toBeUndefined();
    expect(quote.debtPayoff).toBeUndefined();
    expect(quote.sellerConcessions).toBeUndefined();
  });
});

describe('domainQuoteToFormValues', () => {
  it('converts domain quote to form values', () => {
    const quote: Quote = {
      id: 'test-id',
      name: 'Quote A',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.065, // Decimal
      apr: 0.067,
      salesPrice: 400000,
      downPayment: 80000,
      loanAmount: 320000,
      overrideLoanAmount: false,
      buydown: 'none',
      fees: [],
    };

    const formValues = domainQuoteToFormValues(quote);

    expect(formValues.id).toBe('test-id');
    expect(formValues.name).toBe('Quote A');
    // Rate should be converted from decimal to percentage
    expect(formValues.rate).toBeCloseTo(6.5);
    expect(formValues.apr).toBeCloseTo(6.7);
    expect(formValues.salesPrice).toBe(400000);
    expect(formValues.loanAmount).toBe(320000);
  });

  it('converts points percentage correctly', () => {
    const quote: Quote = {
      id: 'test-id',
      name: 'Quote A',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.065,
      apr: 0.067,
      loanAmount: 320000,
      pointsPct: 0.015, // Decimal (1.5%)
      buydown: 'none',
      fees: [],
    };

    const formValues = domainQuoteToFormValues(quote);
    expect(formValues.pointsPct).toBeCloseTo(1.5);
  });

  it('converts seller concessions correctly', () => {
    const quote: Quote = {
      id: 'test-id',
      name: 'Quote A',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.065,
      apr: 0.067,
      loanAmount: 320000,
      buydown: 'none',
      fees: [],
      sellerConcessions: { requested: 5000 },
    };

    const formValues = domainQuoteToFormValues(quote);
    expect(formValues.sellerConcessionsRequested).toBe(5000);
  });

  it('handles special program type by defaulting to conventional', () => {
    const quote: Quote = {
      id: 'test-id',
      name: 'Quote A',
      transactionType: 'purchase',
      program: { kind: 'special', code: 'JUMBO' },
      termYears: 30,
      fixed: true,
      rate: 0.065,
      apr: 0.067,
      loanAmount: 320000,
      buydown: 'none',
      fees: [],
    };

    const formValues = domainQuoteToFormValues(quote);
    expect(formValues.program).toBe('conventional');
  });

  it('roundtrips correctly', () => {
    const originalFormValues = getDefaultFormValues('Quote A');
    originalFormValues.pointsPct = 1.5;
    originalFormValues.sellerConcessionsRequested = 5000;

    const quote = formValuesToDomainQuote(originalFormValues);
    const roundTrippedValues = domainQuoteToFormValues(quote);

    expect(roundTrippedValues.id).toBe(originalFormValues.id);
    expect(roundTrippedValues.name).toBe(originalFormValues.name);
    expect(roundTrippedValues.rate).toBeCloseTo(originalFormValues.rate);
    expect(roundTrippedValues.apr).toBeCloseTo(originalFormValues.apr);
    expect(roundTrippedValues.pointsPct).toBeCloseTo(originalFormValues.pointsPct!);
    expect(roundTrippedValues.salesPrice).toBe(originalFormValues.salesPrice);
    expect(roundTrippedValues.loanAmount).toBe(originalFormValues.loanAmount);
    expect(roundTrippedValues.sellerConcessionsRequested).toBe(
      originalFormValues.sellerConcessionsRequested
    );
  });
});

describe('label constants', () => {
  it('has labels for all transaction types', () => {
    expect(transactionTypeLabels.purchase).toBe('Purchase');
    expect(transactionTypeLabels.refinance).toBe('Refinance');
    expect(transactionTypeLabels.cashOutRefi).toBe('Cash-Out Refinance');
  });

  it('has labels for all loan programs', () => {
    expect(loanProgramLabels.conventional).toBe('Conventional');
    expect(loanProgramLabels.fha).toBe('FHA');
    expect(loanProgramLabels.va).toBe('VA');
    expect(loanProgramLabels.usda).toBe('USDA');
  });

  it('has labels for all buydown options', () => {
    expect(buydownLabels.none).toBe('None');
    expect(buydownLabels['1-0']).toBe('1-0 Buydown');
    expect(buydownLabels['1-1']).toBe('1-1 Buydown');
    expect(buydownLabels['2-1']).toBe('2-1 Buydown');
    expect(buydownLabels['3-2-1']).toBe('3-2-1 Buydown');
  });
});
