import { describe, it, expect } from 'vitest';
import { isSpecialProgram, isStandardProgram } from './types';
import type { LoanProgram, StandardLoanProgram, SpecialLoanProgram } from './types';

describe('isSpecialProgram', () => {
  it('returns true for special programs', () => {
    const special: SpecialLoanProgram = { kind: 'special', code: 'JUMBO' };
    expect(isSpecialProgram(special)).toBe(true);
  });

  it('returns false for standard programs', () => {
    const standard: StandardLoanProgram = 'conventional';
    expect(isSpecialProgram(standard)).toBe(false);
    expect(isSpecialProgram('fha')).toBe(false);
    expect(isSpecialProgram('va')).toBe(false);
    expect(isSpecialProgram('usda')).toBe(false);
  });
});

describe('isStandardProgram', () => {
  it('returns true for standard programs', () => {
    expect(isStandardProgram('conventional')).toBe(true);
    expect(isStandardProgram('fha')).toBe(true);
    expect(isStandardProgram('va')).toBe(true);
    expect(isStandardProgram('usda')).toBe(true);
  });

  it('returns false for special programs', () => {
    const special: LoanProgram = { kind: 'special', code: 'JUMBO' };
    expect(isStandardProgram(special)).toBe(false);
  });
});

describe('Type guards work together', () => {
  it('only one guard returns true for any program', () => {
    const programs: LoanProgram[] = [
      'conventional',
      'fha',
      'va',
      'usda',
      { kind: 'special', code: 'JUMBO' },
      { kind: 'special', code: 'ARM-5/1' },
    ];

    programs.forEach((program) => {
      const isSpecial = isSpecialProgram(program);
      const isStandard = isStandardProgram(program);
      // Exactly one should be true
      expect(isSpecial !== isStandard).toBe(true);
    });
  });
});
