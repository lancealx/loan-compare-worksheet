/**
 * Tests for QuoteDisplayCard component.
 */

import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { QuoteDisplayCard } from './quote-display-card';
import type { Quote } from '@/domain/types';

// Helper to wrap component with TooltipProvider
function renderWithProvider(quote: Quote) {
  return render(
    <TooltipProvider>
      <QuoteDisplayCard quote={quote} />
    </TooltipProvider>
  );
}

// Sample purchase quote
const purchaseQuote: Quote = {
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
  pointsPct: 0.01,
  fees: [
    { id: 'fee-1', label: 'Appraisal', amount: 500, category: 'closingCosts' },
    { id: 'fee-2', label: 'Credit Report', amount: 50, category: 'closingCosts' },
    { id: 'fee-3', label: 'Property Taxes (6 mo)', amount: 3000, category: 'prepaids' },
  ],
};

// Sample refinance quote
const refinanceQuote: Quote = {
  id: 'quote-2',
  name: 'Quote B',
  transactionType: 'refinance',
  program: 'fha',
  termYears: 15,
  fixed: false,
  rate: 0.055,
  apr: 0.058,
  loanAmount: 350000,
  debtPayoff: 25000,
  buydown: '2-1',
  hoaMonthly: 250,
  fees: [],
};

// Quote with special program
const specialProgramQuote: Quote = {
  id: 'quote-3',
  name: 'Quote A',
  transactionType: 'purchase',
  program: { kind: 'special', code: 'JUMBO-5/1' },
  termYears: 30,
  fixed: true,
  rate: 0.07,
  apr: 0.072,
  salesPrice: 1000000,
  downPayment: 200000,
  loanAmount: 800000,
  buydown: 'none',
  fees: [],
};

// Quote with seller concessions
const sellerConcessionsQuote: Quote = {
  id: 'quote-4',
  name: 'Quote A',
  transactionType: 'purchase',
  program: 'conventional',
  termYears: 30,
  fixed: true,
  rate: 0.065,
  apr: 0.067,
  salesPrice: 400000,
  downPayment: 80000,
  loanAmount: 320000,
  buydown: 'none',
  sellerConcessions: { requested: 10000 },
  fees: [],
};

describe('QuoteDisplayCard', () => {
  describe('rendering', () => {
    it('renders the quote card', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByTestId('quote-display-card')).toBeInTheDocument();
    });

    it('displays rate and APR prominently', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('6.500%')).toBeInTheDocument();
      expect(screen.getByText('6.700%')).toBeInTheDocument();
      expect(screen.getByText('Rate')).toBeInTheDocument();
      expect(screen.getByText('APR')).toBeInTheDocument();
    });

    it('displays loan details section', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('Loan Details')).toBeInTheDocument();
      expect(screen.getByText('CONVENTIONAL')).toBeInTheDocument();
      expect(screen.getByText('30 years')).toBeInTheDocument();
      expect(screen.getByText('Fixed')).toBeInTheDocument();
      expect(screen.getByText('Purchase')).toBeInTheDocument();
    });

    it('displays transaction details for purchase', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('Transaction Details')).toBeInTheDocument();
      expect(screen.getByText('$500,000')).toBeInTheDocument(); // Sales Price
      expect(screen.getByText('$100,000')).toBeInTheDocument(); // Down Payment
      expect(screen.getByText('$400,000')).toBeInTheDocument(); // Loan Amount
    });

    it('displays points information', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('Additional Details')).toBeInTheDocument();
      expect(screen.getByText('1.00% ($4,000)')).toBeInTheDocument();
    });

    it('displays buydown type', () => {
      renderWithProvider(purchaseQuote);
      // "None" for no buydown
      expect(screen.getByText('None')).toBeInTheDocument();
    });
  });

  describe('fee breakdown', () => {
    it('displays fee breakdown with categories', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('Fee Breakdown')).toBeInTheDocument();
      expect(screen.getByText('Appraisal')).toBeInTheDocument();
      expect(screen.getByText('Credit Report')).toBeInTheDocument();
      expect(screen.getByText('Property Taxes (6 mo)')).toBeInTheDocument();
    });

    it('displays total fees', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('Total Fees')).toBeInTheDocument();
      expect(screen.getByText('$3,550')).toBeInTheDocument(); // 500 + 50 + 3000
    });

    it('hides fee breakdown when no fees', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.queryByText('Fee Breakdown')).not.toBeInTheDocument();
    });
  });

  describe('refinance display', () => {
    it('displays refinance transaction type', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('Refinance')).toBeInTheDocument();
    });

    it('displays debt payoff for refinance', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('Debt Payoff')).toBeInTheDocument();
      expect(screen.getByText('$25,000')).toBeInTheDocument();
    });

    it('displays adjustable rate type', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('Adjustable')).toBeInTheDocument();
    });

    it('displays buydown type when present', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('2-1')).toBeInTheDocument();
    });

    it('displays HOA when present', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('Monthly HOA')).toBeInTheDocument();
      expect(screen.getByText('$250')).toBeInTheDocument();
    });
  });

  describe('special programs', () => {
    it('displays special program code', () => {
      renderWithProvider(specialProgramQuote);
      expect(screen.getByText('JUMBO-5/1')).toBeInTheDocument();
    });
  });

  describe('seller concessions', () => {
    it('displays seller concessions when present', () => {
      renderWithProvider(sellerConcessionsQuote);
      expect(screen.getByText('Seller Concessions')).toBeInTheDocument();
      expect(screen.getByText('$10,000')).toBeInTheDocument();
    });

    it('hides seller concessions when zero', () => {
      const quoteWithZeroConcessions: Quote = {
        ...purchaseQuote,
        sellerConcessions: { requested: 0 },
      };
      renderWithProvider(quoteWithZeroConcessions);
      expect(screen.queryByText('Seller Concessions')).not.toBeInTheDocument();
    });

    it('hides seller concessions when not present', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.queryByText('Seller Concessions')).not.toBeInTheDocument();
    });
  });

  describe('rate formatting', () => {
    it('formats rate with 3 decimal places', () => {
      const quoteWithPreciseRate: Quote = {
        ...purchaseQuote,
        rate: 0.06375, // 6.375%
        apr: 0.06625, // 6.625%
      };
      renderWithProvider(quoteWithPreciseRate);
      expect(screen.getByText('6.375%')).toBeInTheDocument();
      expect(screen.getByText('6.625%')).toBeInTheDocument();
    });
  });

  describe('program display', () => {
    it('displays FHA program', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('FHA')).toBeInTheDocument();
    });

    it('displays VA program', () => {
      const vaQuote: Quote = {
        ...purchaseQuote,
        program: 'va',
      };
      renderWithProvider(vaQuote);
      expect(screen.getByText('VA')).toBeInTheDocument();
    });

    it('displays USDA program', () => {
      const usdaQuote: Quote = {
        ...purchaseQuote,
        program: 'usda',
      };
      renderWithProvider(usdaQuote);
      expect(screen.getByText('USDA')).toBeInTheDocument();
    });
  });

  describe('cash-out refinance', () => {
    it('displays cash-out refinance type', () => {
      const cashOutQuote: Quote = {
        ...refinanceQuote,
        transactionType: 'cashOutRefi',
      };
      renderWithProvider(cashOutQuote);
      expect(screen.getByText('Cash-Out Refinance')).toBeInTheDocument();
    });
  });

  describe('term display', () => {
    it('displays 15-year term', () => {
      renderWithProvider(refinanceQuote);
      expect(screen.getByText('15 years')).toBeInTheDocument();
    });

    it('displays 30-year term', () => {
      renderWithProvider(purchaseQuote);
      expect(screen.getByText('30 years')).toBeInTheDocument();
    });
  });

  describe('points display', () => {
    it('shows "None" when no points', () => {
      const noPointsQuote: Quote = {
        ...purchaseQuote,
        pointsPct: undefined,
      };
      renderWithProvider(noPointsQuote);
      // Find the Points label and check its value
      const pointsLabel = screen.getByText('Points');
      const pointsValue = pointsLabel.parentElement?.querySelector('p');
      expect(pointsValue?.textContent).toBe('None');
    });

    it('shows "None" when points are zero', () => {
      const zeroPointsQuote: Quote = {
        ...purchaseQuote,
        pointsPct: 0,
      };
      renderWithProvider(zeroPointsQuote);
      const pointsLabel = screen.getByText('Points');
      const pointsValue = pointsLabel.parentElement?.querySelector('p');
      expect(pointsValue?.textContent).toBe('None');
    });
  });
});
