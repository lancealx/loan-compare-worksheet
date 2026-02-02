/**
 * Tests for CustomerViewContent component.
 */

import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CustomerViewContent } from './customer-view-content';
import type { ComparisonScenario, LOProfile } from '@/domain/types';

// Sample LO profile
const sampleProfile: LOProfile = {
  id: 'lo-1',
  name: 'Jane Smith',
  phone: '5551234567',
  nmls: '123456',
  officeAddress: '123 Main St, Suite 100',
  website: 'https://example.com',
};

// Sample comparison scenario
const sampleScenario: ComparisonScenario = {
  id: 'scenario-1',
  title: 'Home Purchase Comparison',
  createdByLOId: 'lo-1',
  customerEmail: 'customer@example.com',
  quoteA: {
    id: 'quote-a',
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
      { id: 'fee-1', label: 'Appraisal', amount: 500, category: 'closingCosts' },
    ],
  },
  quoteB: {
    id: 'quote-b',
    name: 'Quote B',
    transactionType: 'purchase',
    program: 'conventional',
    termYears: 30,
    fixed: true,
    rate: 0.06,
    apr: 0.065,
    salesPrice: 500000,
    downPayment: 100000,
    loanAmount: 400000,
    buydown: 'none',
    pointsPct: 0.02,
    fees: [
      { id: 'fee-2', label: 'Appraisal', amount: 500, category: 'closingCosts' },
    ],
  },
};

describe('CustomerViewContent', () => {
  describe('rendering', () => {
    it('renders the scenario title', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
          recipientEmail="customer@example.com"
        />
      );
      expect(screen.getByText('Home Purchase Comparison')).toBeInTheDocument();
    });

    it('shows default title when scenario title is empty', () => {
      const scenarioWithoutTitle = { ...sampleScenario, title: undefined };
      render(
        <CustomerViewContent
          scenario={scenarioWithoutTitle}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByText('Loan Quote Comparison')).toBeInTheDocument();
    });

    it('shows recipient email when provided', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
          recipientEmail="customer@example.com"
        />
      );
      expect(screen.getByText('Prepared for: customer@example.com')).toBeInTheDocument();
    });

    it('hides recipient email when not provided', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.queryByText(/Prepared for:/)).not.toBeInTheDocument();
    });
  });

  describe('LO profile', () => {
    it('renders LO profile card when provided', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByTestId('lo-profile-compact')).toBeInTheDocument();
      expect(screen.getByTestId('lo-name')).toHaveTextContent('Jane Smith');
    });

    it('does not render LO profile when null', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={null}
        />
      );
      expect(screen.queryByTestId('lo-profile-compact')).not.toBeInTheDocument();
    });
  });

  describe('quote display', () => {
    it('renders both Quote A and Quote B headers', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      // Check for quote name headers
      expect(screen.getByRole('heading', { name: 'Quote A' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Quote B' })).toBeInTheDocument();
    });

    it('renders QuoteDisplayCard for each quote', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      const displayCards = screen.getAllByTestId('quote-display-card');
      expect(displayCards).toHaveLength(2);
    });

    it('renders PaymentCard for each quote', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      // Payment cards show P&I sections
      const pandiSections = screen.getAllByTestId('pandi-section');
      expect(pandiSections).toHaveLength(2);
    });
  });

  describe('comparison badges', () => {
    it('renders comparison badges container for Quote A', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      // Quote B has better rate, so it should have the Best Payment badge
      // Quote A should have no badges in this scenario
      const badgesA = screen.queryByTestId('comparison-badges-a');
      // The badges component may or may not render depending on who wins
      expect(badgesA).toBeInTheDocument();
    });

    it('renders comparison badges container for Quote B', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      const badgesB = screen.queryByTestId('comparison-badges-b');
      expect(badgesB).toBeInTheDocument();
    });
  });

  describe('break-even analysis', () => {
    it('renders break-even analysis section', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByText('Quote Comparison Analysis')).toBeInTheDocument();
    });

    it('shows PITI values for both quotes', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByTestId('piti-a')).toBeInTheDocument();
      expect(screen.getByTestId('piti-b')).toBeInTheDocument();
    });

    it('shows cash to close values for both quotes', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByTestId('cash-to-close-a')).toBeInTheDocument();
      expect(screen.getByTestId('cash-to-close-b')).toBeInTheDocument();
    });

    it('shows break-even section', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByTestId('break-even-section')).toBeInTheDocument();
    });

    it('shows explanation text', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByTestId('explanation-section')).toBeInTheDocument();
    });
  });

  describe('footer', () => {
    it('renders the footer with contact information', () => {
      render(
        <CustomerViewContent
          scenario={sampleScenario}
          loProfile={sampleProfile}
        />
      );
      expect(
        screen.getByText('This is a secure, read-only view of your loan quote comparison.')
      ).toBeInTheDocument();
      expect(
        screen.getByText('For questions or to make changes, please contact your loan officer.')
      ).toBeInTheDocument();
    });
  });

  describe('real-world scenarios', () => {
    it('handles scenario with buydown quotes', () => {
      const buydownScenario: ComparisonScenario = {
        ...sampleScenario,
        quoteA: {
          ...sampleScenario.quoteA,
          buydown: '2-1',
        },
      };
      render(
        <CustomerViewContent
          scenario={buydownScenario}
          loProfile={sampleProfile}
        />
      );
      // Should render without error and show buydown info
      expect(screen.getByText('2-1 Buydown Schedule')).toBeInTheDocument();
    });

    it('handles scenario with HOA', () => {
      const hoaScenario: ComparisonScenario = {
        ...sampleScenario,
        quoteA: {
          ...sampleScenario.quoteA,
          hoaMonthly: 300,
        },
      };
      render(
        <CustomerViewContent
          scenario={hoaScenario}
          loProfile={sampleProfile}
        />
      );
      expect(screen.getByText('$300')).toBeInTheDocument();
    });

    it('handles refinance scenario', () => {
      const refiScenario: ComparisonScenario = {
        ...sampleScenario,
        quoteA: {
          ...sampleScenario.quoteA,
          transactionType: 'refinance',
          salesPrice: undefined,
          downPayment: undefined,
          debtPayoff: 25000,
        },
        quoteB: {
          ...sampleScenario.quoteB,
          transactionType: 'refinance',
          salesPrice: undefined,
          downPayment: undefined,
          debtPayoff: 25000,
        },
      };
      render(
        <CustomerViewContent
          scenario={refiScenario}
          loProfile={sampleProfile}
        />
      );
      // Should render refinance without errors
      expect(screen.getAllByText('Refinance')).toHaveLength(2);
    });
  });
});
