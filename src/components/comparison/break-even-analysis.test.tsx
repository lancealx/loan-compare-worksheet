import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BreakEvenAnalysis } from './break-even-analysis';
import type { ComparisonAnalysis } from '@/analysis';

/**
 * Create a basic comparison analysis for testing.
 */
function createTestAnalysis(overrides: Partial<ComparisonAnalysis> = {}): ComparisonAnalysis {
  return {
    betterPayment: { winner: 'A', winnerValue: 2000, difference: 200 },
    betterCashToClose: { winner: 'B', winnerValue: 50000, difference: 5000 },
    breakEven: {
      months: 25,
      higherUpfrontQuote: 'A',
      higherPaymentQuote: 'B',
      upfrontDifference: 5000,
      monthlySavings: 200,
    },
    explanation: 'Quote A has $5,000 higher upfront costs but $200 lower monthly payment. You would break even in 2 years and 1 month.',
    pitiA: { pAndI: 1800, piti: 2200 },
    pitiB: { pAndI: 2000, piti: 2400 },
    cashToCloseA: 55000,
    cashToCloseB: 50000,
    ...overrides,
  };
}

describe('BreakEvenAnalysis', () => {
  describe('rendering', () => {
    it('renders the component with title', () => {
      const analysis = createTestAnalysis();
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByText('Quote Comparison Analysis')).toBeInTheDocument();
    });

    it('renders payment comparison section', () => {
      const analysis = createTestAnalysis();
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('payment-comparison')).toBeInTheDocument();
      expect(screen.getByText('Monthly PITI')).toBeInTheDocument();
    });

    it('renders cash-to-close comparison section', () => {
      const analysis = createTestAnalysis();
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('cash-to-close-comparison')).toBeInTheDocument();
      expect(screen.getByText('Cash to Close')).toBeInTheDocument();
    });

    it('renders break-even section', () => {
      const analysis = createTestAnalysis();
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('break-even-section')).toBeInTheDocument();
      expect(screen.getByText('Break-even Time')).toBeInTheDocument();
    });

    it('renders explanation section', () => {
      const analysis = createTestAnalysis();
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('explanation-section')).toBeInTheDocument();
      expect(screen.getByText('Summary')).toBeInTheDocument();
    });
  });

  describe('PITI display', () => {
    it('displays PITI values for both quotes', () => {
      const analysis = createTestAnalysis({
        pitiA: { pAndI: 1800, piti: 2200 },
        pitiB: { pAndI: 2000, piti: 2500 },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('piti-a')).toHaveTextContent('$2,200.00');
      expect(screen.getByTestId('piti-b')).toHaveTextContent('$2,500.00');
    });

    it('displays payment difference when not tied', () => {
      const analysis = createTestAnalysis({
        betterPayment: { winner: 'A', winnerValue: 2200, difference: 300 },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('payment-diff')).toHaveTextContent('Difference: $300/mo');
    });

    it('hides payment difference when tied', () => {
      const analysis = createTestAnalysis({
        betterPayment: { winner: 'tie', winnerValue: 2200, difference: 0 },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.queryByTestId('payment-diff')).not.toBeInTheDocument();
    });
  });

  describe('cash-to-close display', () => {
    it('displays cash-to-close values for both quotes', () => {
      const analysis = createTestAnalysis({
        cashToCloseA: 55000,
        cashToCloseB: 48000,
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('cash-to-close-a')).toHaveTextContent('$55,000');
      expect(screen.getByTestId('cash-to-close-b')).toHaveTextContent('$48,000');
    });

    it('displays cash-to-close difference when not tied', () => {
      const analysis = createTestAnalysis({
        betterCashToClose: { winner: 'B', winnerValue: 48000, difference: 7000 },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('cash-to-close-diff')).toHaveTextContent('Difference: $7,000');
    });

    it('hides cash-to-close difference when tied', () => {
      const analysis = createTestAnalysis({
        betterCashToClose: { winner: 'tie', winnerValue: 50000, difference: 0 },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.queryByTestId('cash-to-close-diff')).not.toBeInTheDocument();
    });
  });

  describe('break-even time display', () => {
    it('displays break-even time when available', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: 24,
          higherUpfrontQuote: 'A',
          higherPaymentQuote: 'B',
          upfrontDifference: 4800,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('break-even-time')).toHaveTextContent('2 years');
    });

    it('displays months for short break-even', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: 8,
          higherUpfrontQuote: 'A',
          higherPaymentQuote: 'B',
          upfrontDifference: 1600,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('break-even-time')).toHaveTextContent('8 months');
    });

    it('displays years and months for mixed duration', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: 30,
          higherUpfrontQuote: 'A',
          higherPaymentQuote: 'B',
          upfrontDifference: 6000,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('break-even-time')).toHaveTextContent('2 years, 6 months');
    });

    it('displays singular month correctly', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: 1,
          higherUpfrontQuote: 'A',
          higherPaymentQuote: 'B',
          upfrontDifference: 200,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('break-even-time')).toHaveTextContent('1 month');
    });

    it('displays singular year correctly', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: 12,
          higherUpfrontQuote: 'A',
          higherPaymentQuote: 'B',
          upfrontDifference: 2400,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('break-even-time')).toHaveTextContent('1 year');
    });

    it('displays message when no break-even (one quote better in both)', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: null,
          higherUpfrontQuote: 'A',
          higherPaymentQuote: 'A',
          upfrontDifference: 5000,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('no-break-even')).toHaveTextContent('One quote is better in both dimensions');
    });

    it('displays message when no break-even (other cases)', () => {
      const analysis = createTestAnalysis({
        breakEven: {
          months: null,
          higherUpfrontQuote: 'tie',
          higherPaymentQuote: 'B',
          upfrontDifference: 0,
          monthlySavings: 200,
        },
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('no-break-even')).toHaveTextContent('No break-even applicable');
    });
  });

  describe('explanation display', () => {
    it('displays the explanation text', () => {
      const analysis = createTestAnalysis({
        explanation: 'Quote A has $5,000 higher upfront costs but $200 lower monthly payment. You would break even in 2 years.',
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('explanation')).toHaveTextContent(
        'Quote A has $5,000 higher upfront costs but $200 lower monthly payment. You would break even in 2 years.'
      );
    });

    it('displays tie explanation', () => {
      const analysis = createTestAnalysis({
        explanation: 'Both quotes have the same monthly payment and cash-to-close.',
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('explanation')).toHaveTextContent(
        'Both quotes have the same monthly payment and cash-to-close.'
      );
    });
  });

  describe('info tooltips', () => {
    it('renders info tooltip buttons', () => {
      const analysis = createTestAnalysis();
      render(<BreakEvenAnalysis analysis={analysis} />);

      const infoButtons = screen.getAllByRole('button', { name: 'More information' });
      expect(infoButtons.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('real-world scenarios', () => {
    it('displays typical rate buydown comparison', () => {
      const analysis = createTestAnalysis({
        pitiA: { pAndI: 2528.27, piti: 3028.27 },
        pitiB: { pAndI: 2371.45, piti: 2871.45 },
        cashToCloseA: 83500,
        cashToCloseB: 87200,
        betterPayment: { winner: 'B', winnerValue: 2871.45, difference: 156.82 },
        betterCashToClose: { winner: 'A', winnerValue: 83500, difference: 3700 },
        breakEven: {
          months: 24,
          higherUpfrontQuote: 'B',
          higherPaymentQuote: 'A',
          upfrontDifference: 3700,
          monthlySavings: 156.82,
        },
        explanation: 'Quote B has $3,700 higher upfront costs but $157 lower monthly payment. You would break even in 2 years.',
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('piti-a')).toHaveTextContent('$3,028.27');
      expect(screen.getByTestId('piti-b')).toHaveTextContent('$2,871.45');
      expect(screen.getByTestId('cash-to-close-a')).toHaveTextContent('$83,500');
      expect(screen.getByTestId('cash-to-close-b')).toHaveTextContent('$87,200');
      expect(screen.getByTestId('break-even-time')).toHaveTextContent('2 years');
    });

    it('displays same-quote-wins-both scenario', () => {
      const analysis = createTestAnalysis({
        pitiA: { pAndI: 2371.45, piti: 2871.45 },
        pitiB: { pAndI: 2528.27, piti: 3028.27 },
        cashToCloseA: 83500,
        cashToCloseB: 87200,
        betterPayment: { winner: 'A', winnerValue: 2871.45, difference: 156.82 },
        betterCashToClose: { winner: 'A', winnerValue: 83500, difference: 3700 },
        breakEven: {
          months: null,
          higherUpfrontQuote: 'B',
          higherPaymentQuote: 'B',
          upfrontDifference: 3700,
          monthlySavings: 156.82,
        },
        explanation: 'Quote A has both lower monthly payment ($157 less) and lower upfront costs ($3,700 less).',
      });
      render(<BreakEvenAnalysis analysis={analysis} />);

      expect(screen.getByTestId('no-break-even')).toHaveTextContent('One quote is better in both dimensions');
    });
  });
});
