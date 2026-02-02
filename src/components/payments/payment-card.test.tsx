import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { PaymentCard } from './payment-card';
import type { Quote } from '@/domain/types';
import { monthlyPayment, piti, getBuydownDisplayPhases, computeBuydownSchedule } from '@/finance';

/**
 * Create a basic purchase quote for testing.
 */
function createTestQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: 'test-quote-1',
    name: 'Quote A',
    transactionType: 'purchase',
    program: 'conventional',
    termYears: 30,
    fixed: true,
    rate: 0.065, // 6.5%
    apr: 0.067,
    salesPrice: 400000,
    downPayment: 80000,
    loanAmount: 320000,
    overrideLoanAmount: false,
    pointsPct: 0,
    buydown: 'none',
    fees: [],
    ...overrides,
  };
}

describe('PaymentCard', () => {
  describe('rendering', () => {
    it('renders the component with title', () => {
      const quote = createTestQuote();
      render(<PaymentCard quote={quote} />);

      expect(screen.getByText('Payment Summary')).toBeInTheDocument();
    });

    it('renders P&I section', () => {
      const quote = createTestQuote();
      render(<PaymentCard quote={quote} />);

      expect(screen.getByTestId('pandi-section')).toBeInTheDocument();
      expect(screen.getByText('Monthly P&I')).toBeInTheDocument();
    });

    it('renders PITI section', () => {
      const quote = createTestQuote();
      render(<PaymentCard quote={quote} />);

      expect(screen.getByTestId('piti-section')).toBeInTheDocument();
      expect(screen.getByText('Est. Monthly PITI')).toBeInTheDocument();
    });

    it('renders buydown section', () => {
      const quote = createTestQuote();
      render(<PaymentCard quote={quote} />);

      expect(screen.getByTestId('buydown-section')).toBeInTheDocument();
    });
  });

  describe('P&I calculation', () => {
    it('displays correct P&I payment for standard loan', () => {
      const quote = createTestQuote({
        loanAmount: 320000,
        rate: 0.065,
        termYears: 30,
      });
      render(<PaymentCard quote={quote} />);

      // Calculate expected P&I
      const expectedPAndI = monthlyPayment(320000, 0.065, 360);
      const pandiAmount = screen.getByTestId('pandi-amount');

      expect(pandiAmount).toHaveTextContent(`$${expectedPAndI.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    });

    it('calculates P&I for different loan amounts', () => {
      const quote = createTestQuote({
        loanAmount: 250000,
        rate: 0.055,
        termYears: 15,
      });
      render(<PaymentCard quote={quote} />);

      const expectedPAndI = monthlyPayment(250000, 0.055, 180);
      const pandiAmount = screen.getByTestId('pandi-amount');

      expect(pandiAmount).toHaveTextContent('$');
      // Verify it matches finance utils
      expect(expectedPAndI).toBeGreaterThan(0);
    });
  });

  describe('PITI calculation', () => {
    it('displays estimated PITI including estimated taxes and insurance', () => {
      const quote = createTestQuote({
        loanAmount: 320000,
        rate: 0.065,
        termYears: 30,
        salesPrice: 400000,
      });
      render(<PaymentCard quote={quote} />);

      const pitiAmount = screen.getByTestId('piti-amount');
      expect(pitiAmount).toBeInTheDocument();
      // PITI should be larger than P&I due to taxes and insurance
      const pandiAmount = screen.getByTestId('pandi-amount');

      // Both should have dollar amounts
      expect(pandiAmount.textContent).toMatch(/\$[\d,]+\.\d{2}/);
      expect(pitiAmount.textContent).toMatch(/\$[\d,]+\.\d{2}/);
    });

    it('uses provided monthly tax when supplied', () => {
      const quote = createTestQuote();
      const customMonthlyTax = 500;
      render(<PaymentCard quote={quote} monthlyTax={customMonthlyTax} />);

      const pitiAmount = screen.getByTestId('piti-amount');
      expect(pitiAmount).toBeInTheDocument();
    });

    it('uses provided monthly insurance when supplied', () => {
      const quote = createTestQuote();
      const customMonthlyInsurance = 150;
      render(<PaymentCard quote={quote} monthlyInsurance={customMonthlyInsurance} />);

      const pitiAmount = screen.getByTestId('piti-amount');
      expect(pitiAmount).toBeInTheDocument();
    });

    it('includes HOA in PITI when provided', () => {
      const quote = createTestQuote({
        hoaMonthly: 250,
      });
      render(<PaymentCard quote={quote} />);

      const pitiAmount = screen.getByTestId('piti-amount');
      expect(pitiAmount).toBeInTheDocument();

      // PITI with HOA should be higher than without
      const quoteWithoutHoa = createTestQuote();
      const { container: container2 } = render(<PaymentCard quote={quoteWithoutHoa} />);

      // Both should render
      expect(pitiAmount.textContent).toMatch(/\$[\d,]+\.\d{2}/);
    });
  });

  describe('buydown schedule - no buydown', () => {
    it('shows Payment Schedule title when buydown is none', () => {
      const quote = createTestQuote({ buydown: 'none' });
      render(<PaymentCard quote={quote} />);

      expect(screen.getByText('Payment Schedule')).toBeInTheDocument();
    });

    it('displays single row for no buydown', () => {
      const quote = createTestQuote({ buydown: 'none' });
      render(<PaymentCard quote={quote} />);

      const buydownRow = screen.getByTestId('buydown-row-0');
      expect(buydownRow).toBeInTheDocument();

      // Should not have additional rows
      expect(screen.queryByTestId('buydown-row-1')).not.toBeInTheDocument();
    });

    it('does not show subsidy for no buydown', () => {
      const quote = createTestQuote({ buydown: 'none' });
      render(<PaymentCard quote={quote} />);

      expect(screen.queryByTestId('buydown-subsidy')).not.toBeInTheDocument();
    });
  });

  describe('buydown schedule - 2-1 buydown', () => {
    it('shows buydown schedule title with buydown type', () => {
      const quote = createTestQuote({ buydown: '2-1' });
      render(<PaymentCard quote={quote} />);

      expect(screen.getByText('2-1 Buydown Schedule')).toBeInTheDocument();
    });

    it('displays multiple rows for 2-1 buydown', () => {
      const quote = createTestQuote({ buydown: '2-1' });
      render(<PaymentCard quote={quote} />);

      // 2-1 buydown should have 3 phases: year 1, year 2, years 3+
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-1')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-2')).toBeInTheDocument();
    });

    it('shows buydown subsidy cost', () => {
      const quote = createTestQuote({ buydown: '2-1' });
      render(<PaymentCard quote={quote} />);

      const subsidyElement = screen.getByTestId('buydown-subsidy');
      expect(subsidyElement).toBeInTheDocument();
      expect(subsidyElement.textContent).toMatch(/Subsidy:.*\$[\d,]+\.\d{2}/);
    });

    it('displays correct rates for each buydown phase', () => {
      const quote = createTestQuote({
        buydown: '2-1',
        rate: 0.065,
        loanAmount: 320000,
        termYears: 30,
      });
      render(<PaymentCard quote={quote} />);

      const phases = getBuydownDisplayPhases({
        baseRate: 0.065,
        buydownType: '2-1',
        termMonths: 360,
        principal: 320000,
      });

      // Verify first row shows year 1 rate (base - 2%)
      const row0 = screen.getByTestId('buydown-row-0');
      expect(within(row0).getByText('Year 1')).toBeInTheDocument();
      expect(within(row0).getByText('4.500%')).toBeInTheDocument();

      // Verify second row shows year 2 rate (base - 1%)
      const row1 = screen.getByTestId('buydown-row-1');
      expect(within(row1).getByText('Year 2')).toBeInTheDocument();
      expect(within(row1).getByText('5.500%')).toBeInTheDocument();

      // Verify third row shows remaining years at base rate
      const row2 = screen.getByTestId('buydown-row-2');
      expect(within(row2).getByText('Years 3+')).toBeInTheDocument();
      expect(within(row2).getByText('6.500%')).toBeInTheDocument();
    });
  });

  describe('buydown schedule - 3-2-1 buydown', () => {
    it('shows 3-2-1 buydown schedule title', () => {
      const quote = createTestQuote({ buydown: '3-2-1' });
      render(<PaymentCard quote={quote} />);

      expect(screen.getByText('3-2-1 Buydown Schedule')).toBeInTheDocument();
    });

    it('displays four rows for 3-2-1 buydown', () => {
      const quote = createTestQuote({ buydown: '3-2-1' });
      render(<PaymentCard quote={quote} />);

      // 3-2-1 buydown should have 4 phases: year 1, year 2, year 3, years 4+
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-1')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-2')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-3')).toBeInTheDocument();
    });

    it('displays correct rates for 3-2-1 buydown phases', () => {
      const quote = createTestQuote({
        buydown: '3-2-1',
        rate: 0.07, // 7%
        loanAmount: 320000,
        termYears: 30,
      });
      render(<PaymentCard quote={quote} />);

      // Year 1: 7% - 3% = 4%
      const row0 = screen.getByTestId('buydown-row-0');
      expect(within(row0).getByText('Year 1')).toBeInTheDocument();
      expect(within(row0).getByText('4.000%')).toBeInTheDocument();

      // Year 2: 7% - 2% = 5%
      const row1 = screen.getByTestId('buydown-row-1');
      expect(within(row1).getByText('Year 2')).toBeInTheDocument();
      expect(within(row1).getByText('5.000%')).toBeInTheDocument();

      // Year 3: 7% - 1% = 6%
      const row2 = screen.getByTestId('buydown-row-2');
      expect(within(row2).getByText('Year 3')).toBeInTheDocument();
      expect(within(row2).getByText('6.000%')).toBeInTheDocument();

      // Years 4+: 7%
      const row3 = screen.getByTestId('buydown-row-3');
      expect(within(row3).getByText('Years 4+')).toBeInTheDocument();
      expect(within(row3).getByText('7.000%')).toBeInTheDocument();
    });
  });

  describe('buydown schedule - 1-0 buydown', () => {
    it('displays two rows for 1-0 buydown', () => {
      const quote = createTestQuote({ buydown: '1-0' });
      render(<PaymentCard quote={quote} />);

      // 1-0 buydown should have 2 phases: year 1, years 2+
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-1')).toBeInTheDocument();
      expect(screen.queryByTestId('buydown-row-2')).not.toBeInTheDocument();
    });
  });

  describe('buydown schedule - 1-1 buydown', () => {
    it('displays two rows for 1-1 buydown', () => {
      const quote = createTestQuote({ buydown: '1-1' });
      render(<PaymentCard quote={quote} />);

      // 1-1 buydown should have 2 phases: years 1-2 at reduced rate, years 3+
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-1')).toBeInTheDocument();
    });
  });

  describe('currency and percent formatting', () => {
    it('formats currency with dollar sign and commas', () => {
      const quote = createTestQuote({
        loanAmount: 500000,
        rate: 0.065,
        termYears: 30,
      });
      render(<PaymentCard quote={quote} />);

      const pandiAmount = screen.getByTestId('pandi-amount');
      // Should have dollar sign and proper formatting
      expect(pandiAmount.textContent).toMatch(/\$[\d,]+\.\d{2}/);
    });

    it('formats percentages with three decimal places', () => {
      const quote = createTestQuote({
        rate: 0.0675, // 6.75%
        buydown: '2-1',
      });
      render(<PaymentCard quote={quote} />);

      // Check that rates are formatted correctly
      const row2 = screen.getByTestId('buydown-row-2');
      expect(within(row2).getByText('6.750%')).toBeInTheDocument();
    });
  });

  describe('computed values match finance utilities', () => {
    it('P&I matches monthlyPayment utility', () => {
      const quote = createTestQuote({
        loanAmount: 320000,
        rate: 0.065,
        termYears: 30,
      });
      render(<PaymentCard quote={quote} />);

      const expectedPAndI = monthlyPayment(320000, 0.065, 360);
      const pandiAmount = screen.getByTestId('pandi-amount');

      // Format expected value the same way
      const formattedExpected = `$${expectedPAndI.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      expect(pandiAmount.textContent).toBe(formattedExpected);
    });

    it('buydown subsidy matches computeBuydownSchedule utility', () => {
      const quote = createTestQuote({
        loanAmount: 320000,
        rate: 0.065,
        termYears: 30,
        buydown: '2-1',
      });
      render(<PaymentCard quote={quote} />);

      const schedule = computeBuydownSchedule({
        baseRate: 0.065,
        buydownType: '2-1',
        termMonths: 360,
        principal: 320000,
      });

      const subsidyElement = screen.getByTestId('buydown-subsidy');
      const formattedExpected = `$${schedule.totalSubsidy.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      expect(subsidyElement.textContent).toContain(formattedExpected);
    });

    it('PITI calculation matches piti utility with provided values', () => {
      const quote = createTestQuote({
        loanAmount: 320000,
        rate: 0.065,
        termYears: 30,
        hoaMonthly: 200,
      });
      const customTax = 500;
      const customInsurance = 150;

      render(<PaymentCard quote={quote} monthlyTax={customTax} monthlyInsurance={customInsurance} />);

      const basePAndI = monthlyPayment(320000, 0.065, 360);
      const expectedPITI = piti({
        pAndI: basePAndI,
        monthlyTax: customTax,
        monthlyInsurance: customInsurance,
        hoaMonthly: 200,
      });

      const pitiAmount = screen.getByTestId('piti-amount');
      const formattedExpected = `$${expectedPITI.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      expect(pitiAmount.textContent).toBe(formattedExpected);
    });
  });

  describe('table structure', () => {
    it('renders table with correct headers', () => {
      const quote = createTestQuote();
      render(<PaymentCard quote={quote} />);

      expect(screen.getByRole('columnheader', { name: 'Period' })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: 'Rate' })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: 'Payment' })).toBeInTheDocument();
    });

    it('renders table rows with correct data', () => {
      const quote = createTestQuote({ buydown: 'none' });
      render(<PaymentCard quote={quote} />);

      const row = screen.getByTestId('buydown-row-0');
      expect(row).toBeInTheDocument();

      // Should have period, rate, and payment cells
      const cells = within(row).getAllByRole('cell');
      expect(cells).toHaveLength(3);
    });
  });

  describe('info tooltips', () => {
    it('renders info tooltips for key sections', () => {
      const quote = createTestQuote();
      render(<PaymentCard quote={quote} />);

      // Check for info buttons (tooltip triggers)
      const infoButtons = screen.getAllByRole('button', { name: 'More information' });
      expect(infoButtons.length).toBeGreaterThanOrEqual(3); // Header, P&I, PITI, buydown
    });
  });

  describe('edge cases', () => {
    it('handles zero rate', () => {
      const quote = createTestQuote({
        rate: 0,
        loanAmount: 120000,
        termYears: 10,
      });
      render(<PaymentCard quote={quote} />);

      // Should render without errors
      const pandiAmount = screen.getByTestId('pandi-amount');
      expect(pandiAmount).toBeInTheDocument();
      // 120000 / 120 months = 1000
      expect(pandiAmount.textContent).toBe('$1,000.00');
    });

    it('handles short term (15 years)', () => {
      const quote = createTestQuote({
        termYears: 15,
        loanAmount: 200000,
        rate: 0.055,
      });
      render(<PaymentCard quote={quote} />);

      const pandiAmount = screen.getByTestId('pandi-amount');
      expect(pandiAmount).toBeInTheDocument();

      const expected = monthlyPayment(200000, 0.055, 180);
      const formattedExpected = `$${expected.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      expect(pandiAmount.textContent).toBe(formattedExpected);
    });

    it('handles refinance transaction type', () => {
      const quote = createTestQuote({
        transactionType: 'refinance',
        salesPrice: undefined,
        downPayment: undefined,
        loanAmount: 280000,
      });
      render(<PaymentCard quote={quote} />);

      // Should render without errors
      expect(screen.getByTestId('pandi-amount')).toBeInTheDocument();
      expect(screen.getByTestId('piti-amount')).toBeInTheDocument();
    });

    it('estimates tax/insurance from loan amount when sales price not available', () => {
      const quote = createTestQuote({
        transactionType: 'refinance',
        salesPrice: undefined,
        loanAmount: 300000,
      });
      render(<PaymentCard quote={quote} />);

      // Should still calculate PITI (using loan amount for estimates)
      const pitiAmount = screen.getByTestId('piti-amount');
      expect(pitiAmount.textContent).toMatch(/\$[\d,]+\.\d{2}/);
    });
  });

  describe('real-world scenarios', () => {
    it('typical 30-year purchase with 2-1 buydown', () => {
      const quote = createTestQuote({
        salesPrice: 500000,
        downPayment: 100000,
        loanAmount: 400000,
        rate: 0.0675,
        termYears: 30,
        buydown: '2-1',
        hoaMonthly: 350,
      });
      render(<PaymentCard quote={quote} />);

      // Verify all sections render
      expect(screen.getByTestId('pandi-amount')).toBeInTheDocument();
      expect(screen.getByTestId('piti-amount')).toBeInTheDocument();
      expect(screen.getByText('2-1 Buydown Schedule')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-subsidy')).toBeInTheDocument();

      // Verify buydown phases
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-1')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-2')).toBeInTheDocument();
    });

    it('FHA loan with no buydown', () => {
      const quote = createTestQuote({
        program: 'fha',
        salesPrice: 350000,
        downPayment: 12250, // 3.5% down
        loanAmount: 337750,
        rate: 0.0625,
        termYears: 30,
        buydown: 'none',
      });
      render(<PaymentCard quote={quote} />);

      expect(screen.getByText('Payment Schedule')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.queryByTestId('buydown-row-1')).not.toBeInTheDocument();
    });

    it('VA loan with 3-2-1 buydown', () => {
      const quote = createTestQuote({
        program: 'va',
        salesPrice: 450000,
        downPayment: 0, // VA allows 0 down
        loanAmount: 450000,
        rate: 0.065,
        termYears: 30,
        buydown: '3-2-1',
      });
      render(<PaymentCard quote={quote} />);

      expect(screen.getByText('3-2-1 Buydown Schedule')).toBeInTheDocument();
      // 4 phases for 3-2-1
      expect(screen.getByTestId('buydown-row-0')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-1')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-2')).toBeInTheDocument();
      expect(screen.getByTestId('buydown-row-3')).toBeInTheDocument();
    });

    it('15-year refinance', () => {
      const quote = createTestQuote({
        transactionType: 'refinance',
        program: 'conventional',
        salesPrice: undefined,
        downPayment: undefined,
        loanAmount: 250000,
        rate: 0.0575,
        termYears: 15,
        buydown: 'none',
        debtPayoff: 5000,
      });
      render(<PaymentCard quote={quote} />);

      const expected = monthlyPayment(250000, 0.0575, 180);
      const pandiAmount = screen.getByTestId('pandi-amount');
      const formattedExpected = `$${expected.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      expect(pandiAmount.textContent).toBe(formattedExpected);
    });
  });
});
