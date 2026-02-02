/**
 * Domain types for the loan worksheet application.
 * These types define the core data models for quotes, fees, and LO profiles.
 */

// Transaction types
export type TransactionType = 'purchase' | 'refinance' | 'cashOutRefi';

// Loan programs - can be standard or special
export type StandardLoanProgram = 'conventional' | 'fha' | 'va' | 'usda';
export type SpecialLoanProgram = { kind: 'special'; code: string };
export type LoanProgram = StandardLoanProgram | SpecialLoanProgram;

// Allowed term years
export type TermYears = 10 | 15 | 20 | 25 | 30;

// Rate as decimal (e.g., 0.065 for 6.5%)
export type Rate = number;

// Buydown types
export type BuydownType = 'none' | '1-0' | '1-1' | '2-1' | '3-2-1';

// Fee categories
export type FeeCategory = 'closingCosts' | 'prepaids' | 'attorney' | 'other';

// Fee line item
export interface FeeLine {
  id: string;
  label: string;
  amount: number; // in dollars (will be stored as cents in DB)
  category: FeeCategory;
  editable?: boolean;
}

// Seller concessions
export interface SellerConcessions {
  requested: number;
}

// Quote name - restricted to A or B
export type QuoteName = 'Quote A' | 'Quote B';

// Quote - core data model for a loan quote
export interface Quote {
  id: string;
  name: QuoteName;
  transactionType: TransactionType;
  program: LoanProgram;
  termYears: TermYears;
  fixed: boolean;
  rate: Rate;
  apr: Rate;
  salesPrice?: number;
  downPayment?: number;
  loanAmount: number;
  overrideLoanAmount?: boolean;
  pointsPct?: number;
  buydown: BuydownType;
  hoaMonthly?: number;
  debtPayoff?: number;
  fees: FeeLine[];
  sellerConcessions?: SellerConcessions;
}

// Comparison scenario containing two quotes
export interface ComparisonScenario {
  id: string;
  title?: string;
  quoteA: Quote;
  quoteB: Quote;
  createdByLOId: string;
  customerEmail?: string;
}

// Loan Officer profile
export interface LOProfile {
  id: string;
  name: string;
  phone: string;
  website?: string;
  nmls: string;
  officeAddress: string;
  photoUrl?: string;
}

// Helper type guard to check if a program is special
export function isSpecialProgram(program: LoanProgram): program is SpecialLoanProgram {
  return typeof program === 'object' && program.kind === 'special';
}

// Helper type guard to check if a program is standard
export function isStandardProgram(program: LoanProgram): program is StandardLoanProgram {
  return typeof program === 'string';
}
