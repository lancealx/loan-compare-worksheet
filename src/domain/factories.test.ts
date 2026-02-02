import { describe, it, expect } from 'vitest';
import {
  generateId,
  createDefaultQuote,
  createQuoteA,
  createQuoteB,
  createDefaultScenario,
  createDefaultLOProfile,
  createFeeLine,
  createDefaultClosingCostFees,
  createDefaultPrepaidFees,
  createQuoteAWithFees,
  createQuoteBWithFees,
} from './factories';
import { quoteSchema, comparisonScenarioSchema, feeLineSchema } from './schemas';

describe('generateId', () => {
  it('generates unique IDs', () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).not.toBe(id2);
  });

  it('generates non-empty strings', () => {
    const id = generateId();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
  });
});

describe('createDefaultQuote', () => {
  it('creates Quote A with correct name', () => {
    const quote = createDefaultQuote('Quote A');
    expect(quote.name).toBe('Quote A');
  });

  it('creates Quote B with correct name', () => {
    const quote = createDefaultQuote('Quote B');
    expect(quote.name).toBe('Quote B');
  });

  it('creates a valid quote that passes schema validation', () => {
    const quote = createDefaultQuote('Quote A');
    expect(() => quoteSchema.parse(quote)).not.toThrow();
  });

  it('has correct default values', () => {
    const quote = createDefaultQuote('Quote A');
    expect(quote.transactionType).toBe('purchase');
    expect(quote.program).toBe('conventional');
    expect(quote.termYears).toBe(30);
    expect(quote.fixed).toBe(true);
    expect(quote.rate).toBe(0.065);
    expect(quote.apr).toBe(0.067);
    expect(quote.salesPrice).toBe(400000);
    expect(quote.downPayment).toBe(80000);
    expect(quote.loanAmount).toBe(320000);
    expect(quote.overrideLoanAmount).toBe(false);
    expect(quote.pointsPct).toBe(0);
    expect(quote.buydown).toBe('none');
    expect(quote.fees).toEqual([]);
  });

  it('generates unique IDs for each quote', () => {
    const quote1 = createDefaultQuote('Quote A');
    const quote2 = createDefaultQuote('Quote A');
    expect(quote1.id).not.toBe(quote2.id);
  });
});

describe('createQuoteA', () => {
  it('creates a quote named Quote A', () => {
    const quote = createQuoteA();
    expect(quote.name).toBe('Quote A');
  });

  it('passes schema validation', () => {
    const quote = createQuoteA();
    expect(() => quoteSchema.parse(quote)).not.toThrow();
  });
});

describe('createQuoteB', () => {
  it('creates a quote named Quote B', () => {
    const quote = createQuoteB();
    expect(quote.name).toBe('Quote B');
  });

  it('passes schema validation', () => {
    const quote = createQuoteB();
    expect(() => quoteSchema.parse(quote)).not.toThrow();
  });
});

describe('createDefaultScenario', () => {
  it('creates a valid scenario that passes schema validation', () => {
    const scenario = createDefaultScenario('lo-123');
    expect(() => comparisonScenarioSchema.parse(scenario)).not.toThrow();
  });

  it('sets the correct LO ID', () => {
    const scenario = createDefaultScenario('lo-456');
    expect(scenario.createdByLOId).toBe('lo-456');
  });

  it('includes Quote A and Quote B', () => {
    const scenario = createDefaultScenario('lo-123');
    expect(scenario.quoteA.name).toBe('Quote A');
    expect(scenario.quoteB.name).toBe('Quote B');
  });

  it('generates unique IDs for scenario and quotes', () => {
    const scenario = createDefaultScenario('lo-123');
    expect(scenario.id).not.toBe(scenario.quoteA.id);
    expect(scenario.id).not.toBe(scenario.quoteB.id);
    expect(scenario.quoteA.id).not.toBe(scenario.quoteB.id);
  });
});

describe('createDefaultLOProfile', () => {
  it('creates a profile with empty fields', () => {
    const profile = createDefaultLOProfile();
    expect(profile.name).toBe('');
    expect(profile.phone).toBe('');
    expect(profile.nmls).toBe('');
    expect(profile.officeAddress).toBe('');
    expect(profile.website).toBeUndefined();
    expect(profile.photoUrl).toBeUndefined();
  });

  it('generates a unique ID', () => {
    const profile1 = createDefaultLOProfile();
    const profile2 = createDefaultLOProfile();
    expect(profile1.id).not.toBe(profile2.id);
  });

  // Note: Default profile with empty strings won't pass schema validation
  // This is intentional - the profile needs to be filled in before use
});

describe('createFeeLine', () => {
  it('creates a valid fee line', () => {
    const fee = createFeeLine('Appraisal Fee', 500, 'closingCosts');
    expect(() => feeLineSchema.parse(fee)).not.toThrow();
  });

  it('sets label, amount, and category correctly', () => {
    const fee = createFeeLine('Title Insurance', 1200, 'attorney');
    expect(fee.label).toBe('Title Insurance');
    expect(fee.amount).toBe(1200);
    expect(fee.category).toBe('attorney');
  });

  it('defaults editable to true', () => {
    const fee = createFeeLine('Test Fee', 100, 'other');
    expect(fee.editable).toBe(true);
  });

  it('allows overriding editable', () => {
    const fee = createFeeLine('Fixed Fee', 100, 'other', false);
    expect(fee.editable).toBe(false);
  });

  it('generates unique IDs', () => {
    const fee1 = createFeeLine('Fee 1', 100, 'other');
    const fee2 = createFeeLine('Fee 2', 200, 'other');
    expect(fee1.id).not.toBe(fee2.id);
  });
});

describe('createDefaultClosingCostFees', () => {
  it('creates an array of closing cost fees', () => {
    const fees = createDefaultClosingCostFees();
    expect(Array.isArray(fees)).toBe(true);
    expect(fees.length).toBeGreaterThan(0);
  });

  it('all fees have closingCosts category', () => {
    const fees = createDefaultClosingCostFees();
    fees.forEach((fee) => {
      expect(fee.category).toBe('closingCosts');
    });
  });

  it('all fees pass schema validation', () => {
    const fees = createDefaultClosingCostFees();
    fees.forEach((fee) => {
      expect(() => feeLineSchema.parse(fee)).not.toThrow();
    });
  });
});

describe('createDefaultPrepaidFees', () => {
  it('creates an array of prepaid fees', () => {
    const fees = createDefaultPrepaidFees();
    expect(Array.isArray(fees)).toBe(true);
    expect(fees.length).toBeGreaterThan(0);
  });

  it('all fees have prepaids category', () => {
    const fees = createDefaultPrepaidFees();
    fees.forEach((fee) => {
      expect(fee.category).toBe('prepaids');
    });
  });

  it('all fees pass schema validation', () => {
    const fees = createDefaultPrepaidFees();
    fees.forEach((fee) => {
      expect(() => feeLineSchema.parse(fee)).not.toThrow();
    });
  });
});

describe('createQuoteAWithFees', () => {
  it('creates Quote A with default fees', () => {
    const quote = createQuoteAWithFees();
    expect(quote.name).toBe('Quote A');
    expect(quote.fees.length).toBeGreaterThan(0);
  });

  it('passes schema validation', () => {
    const quote = createQuoteAWithFees();
    expect(() => quoteSchema.parse(quote)).not.toThrow();
  });

  it('includes both closing cost and prepaid fees', () => {
    const quote = createQuoteAWithFees();
    const categories = new Set(quote.fees.map((f) => f.category));
    expect(categories.has('closingCosts')).toBe(true);
    expect(categories.has('prepaids')).toBe(true);
  });
});

describe('createQuoteBWithFees', () => {
  it('creates Quote B with default fees', () => {
    const quote = createQuoteBWithFees();
    expect(quote.name).toBe('Quote B');
    expect(quote.fees.length).toBeGreaterThan(0);
  });

  it('passes schema validation', () => {
    const quote = createQuoteBWithFees();
    expect(() => quoteSchema.parse(quote)).not.toThrow();
  });
});

// Snapshot tests for factory outputs
describe('Factory snapshots', () => {
  it('createDefaultQuote produces consistent structure', () => {
    const quote = createDefaultQuote('Quote A');
    // Remove dynamic ID for snapshot comparison
    const { id: _id, ...quoteWithoutId } = quote;
    expect(quoteWithoutId).toMatchSnapshot();
  });

  it('createDefaultLOProfile produces consistent structure', () => {
    const profile = createDefaultLOProfile();
    // Remove dynamic ID for snapshot comparison
    const { id: _id, ...profileWithoutId } = profile;
    expect(profileWithoutId).toMatchSnapshot();
  });

  it('createDefaultClosingCostFees produces consistent structure', () => {
    const fees = createDefaultClosingCostFees();
    // Remove dynamic IDs for snapshot comparison
    const feesWithoutIds = fees.map(({ id: _id, ...rest }) => rest);
    expect(feesWithoutIds).toMatchSnapshot();
  });

  it('createDefaultPrepaidFees produces consistent structure', () => {
    const fees = createDefaultPrepaidFees();
    // Remove dynamic IDs for snapshot comparison
    const feesWithoutIds = fees.map(({ id: _id, ...rest }) => rest);
    expect(feesWithoutIds).toMatchSnapshot();
  });
});
