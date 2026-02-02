import { describe, it, expect } from 'vitest';
import {
  transactionTypeSchema,
  loanProgramSchema,
  termYearsSchema,
  rateSchema,
  aprSchema,
  buydownTypeSchema,
  feeCategorySchema,
  feeLineSchema,
  sellerConcessionsSchema,
  quoteNameSchema,
  quoteSchema,
  comparisonScenarioSchema,
  loProfileSchema,
} from './schemas';

describe('transactionTypeSchema', () => {
  it('accepts valid transaction types', () => {
    expect(transactionTypeSchema.parse('purchase')).toBe('purchase');
    expect(transactionTypeSchema.parse('refinance')).toBe('refinance');
    expect(transactionTypeSchema.parse('cashOutRefi')).toBe('cashOutRefi');
  });

  it('rejects invalid transaction types', () => {
    expect(() => transactionTypeSchema.parse('invalid')).toThrow();
    expect(() => transactionTypeSchema.parse('')).toThrow();
  });
});

describe('loanProgramSchema', () => {
  it('accepts standard loan programs', () => {
    expect(loanProgramSchema.parse('conventional')).toBe('conventional');
    expect(loanProgramSchema.parse('fha')).toBe('fha');
    expect(loanProgramSchema.parse('va')).toBe('va');
    expect(loanProgramSchema.parse('usda')).toBe('usda');
  });

  it('accepts special loan programs', () => {
    const special = { kind: 'special' as const, code: 'JUMBO' };
    expect(loanProgramSchema.parse(special)).toEqual(special);
  });

  it('rejects special programs with empty code', () => {
    expect(() => loanProgramSchema.parse({ kind: 'special', code: '' })).toThrow();
  });

  it('rejects invalid programs', () => {
    expect(() => loanProgramSchema.parse('invalid')).toThrow();
    expect(() => loanProgramSchema.parse({ kind: 'other', code: 'TEST' })).toThrow();
  });
});

describe('termYearsSchema', () => {
  it('accepts valid term years', () => {
    expect(termYearsSchema.parse(10)).toBe(10);
    expect(termYearsSchema.parse(15)).toBe(15);
    expect(termYearsSchema.parse(20)).toBe(20);
    expect(termYearsSchema.parse(25)).toBe(25);
    expect(termYearsSchema.parse(30)).toBe(30);
  });

  it('rejects invalid term years', () => {
    expect(() => termYearsSchema.parse(5)).toThrow();
    expect(() => termYearsSchema.parse(12)).toThrow();
    expect(() => termYearsSchema.parse(40)).toThrow();
  });
});

describe('rateSchema', () => {
  it('accepts valid rates', () => {
    expect(rateSchema.parse(0)).toBe(0);
    expect(rateSchema.parse(0.065)).toBe(0.065);
    expect(rateSchema.parse(0.25)).toBe(0.25);
  });

  it('rejects rates outside bounds', () => {
    expect(() => rateSchema.parse(-0.01)).toThrow();
    expect(() => rateSchema.parse(0.26)).toThrow();
  });
});

describe('aprSchema', () => {
  it('accepts valid APRs', () => {
    expect(aprSchema.parse(0)).toBe(0);
    expect(aprSchema.parse(0.067)).toBe(0.067);
    expect(aprSchema.parse(0.30)).toBe(0.30);
  });

  it('rejects APRs outside bounds', () => {
    expect(() => aprSchema.parse(-0.01)).toThrow();
    expect(() => aprSchema.parse(0.31)).toThrow();
  });
});

describe('buydownTypeSchema', () => {
  it('accepts valid buydown types', () => {
    expect(buydownTypeSchema.parse('none')).toBe('none');
    expect(buydownTypeSchema.parse('1-0')).toBe('1-0');
    expect(buydownTypeSchema.parse('1-1')).toBe('1-1');
    expect(buydownTypeSchema.parse('2-1')).toBe('2-1');
    expect(buydownTypeSchema.parse('3-2-1')).toBe('3-2-1');
  });

  it('rejects invalid buydown types', () => {
    expect(() => buydownTypeSchema.parse('4-3-2-1')).toThrow();
    expect(() => buydownTypeSchema.parse('')).toThrow();
  });
});

describe('feeCategorySchema', () => {
  it('accepts valid fee categories', () => {
    expect(feeCategorySchema.parse('closingCosts')).toBe('closingCosts');
    expect(feeCategorySchema.parse('prepaids')).toBe('prepaids');
    expect(feeCategorySchema.parse('attorney')).toBe('attorney');
    expect(feeCategorySchema.parse('other')).toBe('other');
  });
});

describe('feeLineSchema', () => {
  it('accepts valid fee lines', () => {
    const feeLine = {
      id: 'fee-1',
      label: 'Appraisal Fee',
      amount: 500,
      category: 'closingCosts' as const,
      editable: true,
    };
    expect(feeLineSchema.parse(feeLine)).toEqual(feeLine);
  });

  it('allows optional editable field', () => {
    const feeLine = {
      id: 'fee-1',
      label: 'Appraisal Fee',
      amount: 500,
      category: 'closingCosts' as const,
    };
    expect(feeLineSchema.parse(feeLine)).toEqual(feeLine);
  });

  it('rejects negative amounts', () => {
    const feeLine = {
      id: 'fee-1',
      label: 'Appraisal Fee',
      amount: -100,
      category: 'closingCosts' as const,
    };
    expect(() => feeLineSchema.parse(feeLine)).toThrow();
  });

  it('rejects empty labels', () => {
    const feeLine = {
      id: 'fee-1',
      label: '',
      amount: 500,
      category: 'closingCosts' as const,
    };
    expect(() => feeLineSchema.parse(feeLine)).toThrow();
  });
});

describe('sellerConcessionsSchema', () => {
  it('accepts valid seller concessions', () => {
    expect(sellerConcessionsSchema.parse({ requested: 5000 })).toEqual({ requested: 5000 });
    expect(sellerConcessionsSchema.parse({ requested: 0 })).toEqual({ requested: 0 });
  });

  it('rejects negative concessions', () => {
    expect(() => sellerConcessionsSchema.parse({ requested: -1000 })).toThrow();
  });
});

describe('quoteNameSchema', () => {
  it('accepts valid quote names', () => {
    expect(quoteNameSchema.parse('Quote A')).toBe('Quote A');
    expect(quoteNameSchema.parse('Quote B')).toBe('Quote B');
  });

  it('rejects invalid quote names', () => {
    expect(() => quoteNameSchema.parse('Quote C')).toThrow();
    expect(() => quoteNameSchema.parse('A')).toThrow();
  });
});

describe('quoteSchema', () => {
  const validPurchaseQuote = {
    id: 'quote-1',
    name: 'Quote A' as const,
    transactionType: 'purchase' as const,
    program: 'conventional' as const,
    termYears: 30 as const,
    fixed: true,
    rate: 0.065,
    apr: 0.067,
    salesPrice: 400000,
    downPayment: 80000,
    loanAmount: 320000,
    overrideLoanAmount: false,
    pointsPct: 0,
    buydown: 'none' as const,
    fees: [],
  };

  const validRefiQuote = {
    id: 'quote-2',
    name: 'Quote B' as const,
    transactionType: 'refinance' as const,
    program: 'conventional' as const,
    termYears: 30 as const,
    fixed: true,
    rate: 0.065,
    apr: 0.067,
    loanAmount: 320000,
    buydown: 'none' as const,
    fees: [],
  };

  it('accepts valid purchase quote', () => {
    expect(() => quoteSchema.parse(validPurchaseQuote)).not.toThrow();
  });

  it('accepts valid refinance quote', () => {
    expect(() => quoteSchema.parse(validRefiQuote)).not.toThrow();
  });

  it('accepts refinance quote with debtPayoff', () => {
    const quoteWithDebtPayoff = { ...validRefiQuote, debtPayoff: 10000 };
    expect(() => quoteSchema.parse(quoteWithDebtPayoff)).not.toThrow();
  });

  it('rejects purchase without salesPrice', () => {
    const { salesPrice: _salesPrice, ...quoteWithoutSalesPrice } = validPurchaseQuote;
    expect(() => quoteSchema.parse(quoteWithoutSalesPrice)).toThrow();
  });

  it('rejects non-purchase with downPayment', () => {
    const refiWithDownPayment = { ...validRefiQuote, downPayment: 80000 };
    expect(() => quoteSchema.parse(refiWithDownPayment)).toThrow();
  });

  it('rejects purchase with debtPayoff', () => {
    const purchaseWithDebtPayoff = { ...validPurchaseQuote, debtPayoff: 10000 };
    expect(() => quoteSchema.parse(purchaseWithDebtPayoff)).toThrow();
  });

  it('validates derived loan amount for purchase', () => {
    const wrongLoanAmount = { ...validPurchaseQuote, loanAmount: 350000 };
    expect(() => quoteSchema.parse(wrongLoanAmount)).toThrow();
  });

  it('allows overridden loan amount to differ', () => {
    const overriddenLoanAmount = {
      ...validPurchaseQuote,
      overrideLoanAmount: true,
      loanAmount: 350000,
    };
    expect(() => quoteSchema.parse(overriddenLoanAmount)).not.toThrow();
  });

  it('accepts quote with fees', () => {
    const quoteWithFees = {
      ...validPurchaseQuote,
      fees: [
        { id: 'fee-1', label: 'Appraisal', amount: 500, category: 'closingCosts' as const },
      ],
    };
    expect(() => quoteSchema.parse(quoteWithFees)).not.toThrow();
  });

  it('accepts quote with seller concessions', () => {
    const quoteWithConcessions = {
      ...validPurchaseQuote,
      sellerConcessions: { requested: 5000 },
    };
    expect(() => quoteSchema.parse(quoteWithConcessions)).not.toThrow();
  });

  it('rejects rate above maximum', () => {
    const highRate = { ...validPurchaseQuote, rate: 0.30 };
    expect(() => quoteSchema.parse(highRate)).toThrow();
  });

  it('rejects apr above maximum', () => {
    const highApr = { ...validPurchaseQuote, apr: 0.35 };
    expect(() => quoteSchema.parse(highApr)).toThrow();
  });
});

describe('comparisonScenarioSchema', () => {
  const validQuoteA = {
    id: 'quote-a',
    name: 'Quote A' as const,
    transactionType: 'purchase' as const,
    program: 'conventional' as const,
    termYears: 30 as const,
    fixed: true,
    rate: 0.065,
    apr: 0.067,
    salesPrice: 400000,
    downPayment: 80000,
    loanAmount: 320000,
    overrideLoanAmount: false,
    buydown: 'none' as const,
    fees: [],
  };

  const validQuoteB = {
    ...validQuoteA,
    id: 'quote-b',
    name: 'Quote B' as const,
    rate: 0.060,
    apr: 0.062,
  };

  it('accepts valid comparison scenario', () => {
    const scenario = {
      id: 'scenario-1',
      title: 'Test Comparison',
      quoteA: validQuoteA,
      quoteB: validQuoteB,
      createdByLOId: 'lo-1',
      customerEmail: 'customer@example.com',
    };
    expect(() => comparisonScenarioSchema.parse(scenario)).not.toThrow();
  });

  it('allows optional fields to be omitted', () => {
    const scenario = {
      id: 'scenario-1',
      quoteA: validQuoteA,
      quoteB: validQuoteB,
      createdByLOId: 'lo-1',
    };
    expect(() => comparisonScenarioSchema.parse(scenario)).not.toThrow();
  });

  it('rejects invalid customer email', () => {
    const scenario = {
      id: 'scenario-1',
      quoteA: validQuoteA,
      quoteB: validQuoteB,
      createdByLOId: 'lo-1',
      customerEmail: 'not-an-email',
    };
    expect(() => comparisonScenarioSchema.parse(scenario)).toThrow();
  });

  it('rejects missing LO ID', () => {
    const scenario = {
      id: 'scenario-1',
      quoteA: validQuoteA,
      quoteB: validQuoteB,
      createdByLOId: '',
    };
    expect(() => comparisonScenarioSchema.parse(scenario)).toThrow();
  });
});

describe('loProfileSchema', () => {
  const validProfile = {
    id: 'lo-1',
    name: 'John Smith',
    phone: '555-123-4567',
    nmls: '12345',
    officeAddress: '123 Main St, City, ST 12345',
  };

  it('accepts valid LO profile', () => {
    expect(() => loProfileSchema.parse(validProfile)).not.toThrow();
  });

  it('accepts profile with optional fields', () => {
    const fullProfile = {
      ...validProfile,
      website: 'https://example.com',
      photoUrl: 'https://example.com/photo.jpg',
    };
    expect(() => loProfileSchema.parse(fullProfile)).not.toThrow();
  });

  it('rejects invalid website URL', () => {
    const invalidWebsite = { ...validProfile, website: 'not-a-url' };
    expect(() => loProfileSchema.parse(invalidWebsite)).toThrow();
  });

  it('rejects invalid photo URL', () => {
    const invalidPhoto = { ...validProfile, photoUrl: 'not-a-url' };
    expect(() => loProfileSchema.parse(invalidPhoto)).toThrow();
  });

  it('rejects empty required fields', () => {
    expect(() => loProfileSchema.parse({ ...validProfile, name: '' })).toThrow();
    expect(() => loProfileSchema.parse({ ...validProfile, phone: '' })).toThrow();
    expect(() => loProfileSchema.parse({ ...validProfile, nmls: '' })).toThrow();
    expect(() => loProfileSchema.parse({ ...validProfile, officeAddress: '' })).toThrow();
  });
});
