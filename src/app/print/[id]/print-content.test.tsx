/**
 * Tests for PrintContent component.
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PrintContent } from './print-content';
import type { ComparisonScenario, LOProfile, Quote } from '@/domain/types';

// Test data factory
function createTestQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: 'quote-1',
    name: 'Quote A',
    transactionType: 'purchase',
    program: 'conventional',
    termYears: 30,
    fixed: true,
    rate: 0.065,
    apr: 0.067,
    salesPrice: 500000,
    downPayment: 100000,
    loanAmount: 400000,
    buydown: 'none',
    fees: [
      { id: 'fee-1', label: 'Origination Fee', amount: 2000, category: 'closingCosts' },
      { id: 'fee-2', label: 'Appraisal', amount: 500, category: 'closingCosts' },
    ],
    ...overrides,
  };
}

function createTestScenario(overrides: Partial<ComparisonScenario> = {}): ComparisonScenario {
  return {
    id: 'scenario-1',
    title: 'Test Comparison',
    quoteA: createTestQuote({ id: 'quote-a', name: 'Quote A' }),
    quoteB: createTestQuote({
      id: 'quote-b',
      name: 'Quote B',
      rate: 0.0625,
      apr: 0.0645,
      pointsPct: 0.01,
    }),
    createdByLOId: 'lo-1',
    customerEmail: 'customer@example.com',
    ...overrides,
  };
}

function createTestLOProfile(overrides: Partial<LOProfile> = {}): LOProfile {
  return {
    id: 'lo-1',
    name: 'John Smith',
    phone: '5551234567',
    nmls: '123456',
    officeAddress: '123 Main St, Anytown, ST 12345',
    ...overrides,
  };
}

describe('PrintContent', () => {
  it('renders scenario title', () => {
    const scenario = createTestScenario({ title: 'My Custom Comparison' });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('My Custom Comparison')).toBeInTheDocument();
  });

  it('renders default title when no title provided', () => {
    const scenario = createTestScenario({ title: undefined });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('Loan Quote Comparison')).toBeInTheDocument();
  });

  it('renders customer email when provided', () => {
    const scenario = createTestScenario({ customerEmail: 'john@example.com' });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText(/Prepared for: john@example.com/)).toBeInTheDocument();
  });

  it('renders both quotes', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Quote names appear in headers and in comparison analysis
    expect(screen.getAllByText('Quote A').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Quote B').length).toBeGreaterThanOrEqual(1);
  });

  it('renders rate and APR for each quote', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Quote A rate/APR
    expect(screen.getByText('6.500%')).toBeInTheDocument();
    expect(screen.getByText('6.700%')).toBeInTheDocument();

    // Quote B rate/APR
    expect(screen.getByText('6.250%')).toBeInTheDocument();
    expect(screen.getByText('6.450%')).toBeInTheDocument();
  });

  it('renders LO profile when provided', () => {
    const scenario = createTestScenario();
    const loProfile = createTestLOProfile({
      name: 'Jane Doe',
      nmls: '654321',
    });
    render(<PrintContent scenario={scenario} loProfile={loProfile} />);

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('NMLS# 654321')).toBeInTheDocument();
  });

  it('renders phone number formatted', () => {
    const scenario = createTestScenario();
    const loProfile = createTestLOProfile({ phone: '5551234567' });
    render(<PrintContent scenario={scenario} loProfile={loProfile} />);

    expect(screen.getByText('(555) 123-4567')).toBeInTheDocument();
  });

  it('renders LO photo when provided', () => {
    const scenario = createTestScenario();
    const loProfile = createTestLOProfile({
      photoUrl: 'https://example.com/photo.jpg',
    });
    render(<PrintContent scenario={scenario} loProfile={loProfile} />);

    const img = screen.getByAltText('John Smith');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/photo.jpg');
  });

  it('does not render LO section when no profile', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.queryByText('NMLS#')).not.toBeInTheDocument();
  });

  it('renders loan details for quotes', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Program
    expect(screen.getAllByText('CONVENTIONAL')).toHaveLength(2);

    // Term
    expect(screen.getAllByText('30 years')).toHaveLength(2);

    // Transaction type
    expect(screen.getAllByText('Purchase')).toHaveLength(2);
  });

  it('renders transaction details', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Sales price and down payment
    expect(screen.getAllByText('$500,000')).toHaveLength(2);
    expect(screen.getAllByText('$100,000')).toHaveLength(2);
  });

  it('renders fee breakdown', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getAllByText('Origination Fee')).toHaveLength(2);
    expect(screen.getAllByText('Appraisal')).toHaveLength(2);
    expect(screen.getAllByText('$2,000')).toHaveLength(2);
    expect(screen.getAllByText('$500')).toHaveLength(2);
  });

  it('renders comparison analysis section', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('Comparison Analysis')).toBeInTheDocument();
  });

  it('renders disclaimer footer', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(
      screen.getByText(/This document is for informational purposes only/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/All rates and terms are subject to change/)
    ).toBeInTheDocument();
  });

  it('renders buydown schedule when buydown is applied', () => {
    const scenario = createTestScenario({
      quoteA: createTestQuote({
        buydown: '2-1',
      }),
    });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('Buydown Schedule')).toBeInTheDocument();
    expect(screen.getByText(/Year 1/)).toBeInTheDocument();
    expect(screen.getByText(/Year 2/)).toBeInTheDocument();
  });

  it('shows "Best Payment" badge for quote with lower payment', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Quote B has lower rate, so it should have lower payment
    expect(screen.getByText('Best Payment')).toBeInTheDocument();
  });

  it('shows "Best Cash to Close" badge when one quote has lower costs', () => {
    const scenario = createTestScenario();
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Quote A has no points, Quote B has 1% points, so A should have lower cash to close
    expect(screen.getByText('Best Cash to Close')).toBeInTheDocument();
  });

  it('renders seller concessions when present', () => {
    const scenario = createTestScenario({
      quoteA: createTestQuote({
        sellerConcessions: { requested: 5000 },
      }),
    });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('Seller Concessions:')).toBeInTheDocument();
    expect(screen.getByText('$5,000')).toBeInTheDocument();
  });

  it('renders monthly HOA when present', () => {
    const scenario = createTestScenario({
      quoteA: createTestQuote({
        hoaMonthly: 250,
      }),
    });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('Monthly HOA:')).toBeInTheDocument();
    expect(screen.getByText('$250')).toBeInTheDocument();
  });

  it('renders debt payoff for refinance transactions', () => {
    const scenario = createTestScenario({
      quoteA: createTestQuote({
        transactionType: 'refinance',
        salesPrice: undefined,
        downPayment: undefined,
        debtPayoff: 50000,
      }),
    });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('Debt Payoff:')).toBeInTheDocument();
    expect(screen.getByText('$50,000')).toBeInTheDocument();
  });

  it('renders special loan program correctly', () => {
    const scenario = createTestScenario({
      quoteA: createTestQuote({
        program: { kind: 'special', code: 'CUSTOM123' },
      }),
    });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    expect(screen.getByText('CUSTOM123')).toBeInTheDocument();
  });

  it('handles zero fees gracefully', () => {
    const scenario = createTestScenario({
      quoteA: createTestQuote({ fees: [] }),
      quoteB: createTestQuote({ fees: [] }),
    });
    render(<PrintContent scenario={scenario} loProfile={null} />);

    // Should still render without errors - quote names appear multiple times
    expect(screen.getAllByText('Quote A').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Quote B').length).toBeGreaterThanOrEqual(1);
  });
});
