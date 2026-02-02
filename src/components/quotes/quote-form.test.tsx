import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuoteForm } from './quote-form';
import { getDefaultFormValues, type QuoteFormValues } from './quote-form-schema';

describe('QuoteForm', () => {
  const defaultValuesA = getDefaultFormValues('Quote A');

  describe('rendering', () => {
    it('renders the quote name as title', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Quote A')).toBeInTheDocument();
    });

    it('renders rate and APR in header', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      // Rate should be displayed as percentage
      expect(screen.getByText('6.500%')).toBeInTheDocument();
      expect(screen.getByText(/APR: 6.700%/)).toBeInTheDocument();
    });

    it('renders badges when provided', () => {
      render(
        <QuoteForm
          defaultValues={defaultValuesA}
          badges={[{ label: 'Best Payment', variant: 'default' }]}
        />
      );
      expect(screen.getByText('Best Payment')).toBeInTheDocument();
    });

    it('renders transaction type select', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Transaction Type')).toBeInTheDocument();
    });

    it('renders loan program select', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Loan Program')).toBeInTheDocument();
    });

    it('renders term select', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Term (Years)')).toBeInTheDocument();
    });

    it('renders fixed rate toggle', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Fixed Rate')).toBeInTheDocument();
    });

    it('renders rate and APR inputs', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByLabelText(/Rate \(%\)/)).toBeInTheDocument();
      expect(screen.getByLabelText(/APR \(%\)/)).toBeInTheDocument();
    });

    it('renders loan amount with override toggle', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Loan Amount')).toBeInTheDocument();
      expect(screen.getByText('Override')).toBeInTheDocument();
    });

    it('renders buydown select', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Buydown')).toBeInTheDocument();
    });

    it('renders HOA input', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('HOA (Monthly)')).toBeInTheDocument();
    });
  });

  describe('conditional fields', () => {
    it('shows sales price for purchase transactions', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Sales Price')).toBeInTheDocument();
    });

    it('shows down payment for purchase transactions', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Down Payment')).toBeInTheDocument();
    });

    it('shows seller concessions for purchase transactions', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.getByText('Seller Concessions')).toBeInTheDocument();
    });

    it('does not show debt payoff for purchase transactions', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      expect(screen.queryByText('Debt Payoff')).not.toBeInTheDocument();
    });

    it('shows debt payoff for refinance transactions', () => {
      const refiValues: QuoteFormValues = {
        ...defaultValuesA,
        transactionType: 'refinance',
      };
      render(<QuoteForm defaultValues={refiValues} />);
      expect(screen.getByText('Debt Payoff')).toBeInTheDocument();
    });

    it('does not show sales price for refinance transactions', () => {
      const refiValues: QuoteFormValues = {
        ...defaultValuesA,
        transactionType: 'refinance',
      };
      render(<QuoteForm defaultValues={refiValues} />);
      expect(screen.queryByText('Sales Price')).not.toBeInTheDocument();
    });
  });

  describe('derived loan amount', () => {
    it('calculates loan amount from sales price and down payment', async () => {
      const user = userEvent.setup();
      render(<QuoteForm defaultValues={defaultValuesA} />);

      // Default values: salesPrice=400000, downPayment=80000, loanAmount=320000
      const loanAmountInput = screen.getByLabelText('Loan Amount') as HTMLInputElement;
      expect(loanAmountInput.value).toBe('320000');

      // Change sales price by selecting all text first then typing new value
      const salesPriceInput = screen.getByLabelText('Sales Price') as HTMLInputElement;
      await user.tripleClick(salesPriceInput);
      await user.keyboard('500000');

      await waitFor(() => {
        expect(loanAmountInput.value).toBe('420000'); // 500000 - 80000
      });
    });

    it('updates loan amount when down payment changes', async () => {
      const user = userEvent.setup();
      render(<QuoteForm defaultValues={defaultValuesA} />);

      const loanAmountInput = screen.getByLabelText('Loan Amount') as HTMLInputElement;
      expect(loanAmountInput.value).toBe('320000');

      // Select all and replace to ensure clean input
      const downPaymentInput = screen.getByLabelText('Down Payment') as HTMLInputElement;
      await user.tripleClick(downPaymentInput);
      await user.keyboard('100000');

      await waitFor(() => {
        expect(loanAmountInput.value).toBe('300000'); // 400000 - 100000
      });
    });

    it('loan amount is disabled when not overriding for purchase', () => {
      render(<QuoteForm defaultValues={defaultValuesA} />);
      const loanAmountInput = screen.getByLabelText('Loan Amount') as HTMLInputElement;
      expect(loanAmountInput).toBeDisabled();
    });

    it('loan amount is enabled when override is toggled', () => {
      const valuesWithOverride: QuoteFormValues = {
        ...defaultValuesA,
        overrideLoanAmount: true,
      };
      render(<QuoteForm defaultValues={valuesWithOverride} />);

      const loanAmountInput = screen.getByLabelText('Loan Amount') as HTMLInputElement;
      expect(loanAmountInput).not.toBeDisabled();
    });
  });

  describe('onChange callback', () => {
    it('calls onChange when form values change', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<QuoteForm defaultValues={defaultValuesA} onChange={onChange} />);

      const rateInput = screen.getByLabelText(/Rate \(%\)/) as HTMLInputElement;
      await user.clear(rateInput);
      await user.type(rateInput, '7');

      await waitFor(
        () => {
          expect(onChange).toHaveBeenCalled();
          const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1][0];
          expect(lastCall.rate).toBe(7);
        },
        { timeout: 1000 }
      );
    });
  });

  describe('read-only mode', () => {
    it('disables all inputs in read-only mode', () => {
      render(<QuoteForm defaultValues={defaultValuesA} readOnly />);

      // Check a few key inputs are disabled
      const rateInput = screen.getByLabelText(/Rate \(%\)/) as HTMLInputElement;
      const aprInput = screen.getByLabelText(/APR \(%\)/) as HTMLInputElement;
      const salesPriceInput = screen.getByLabelText('Sales Price') as HTMLInputElement;

      expect(rateInput).toBeDisabled();
      expect(aprInput).toBeDisabled();
      expect(salesPriceInput).toBeDisabled();
    });
  });
});

describe('Quote Form Schema Utilities', () => {
  describe('getDefaultFormValues', () => {
    it('returns Quote A defaults', () => {
      const values = getDefaultFormValues('Quote A');
      expect(values.name).toBe('Quote A');
      expect(values.transactionType).toBe('purchase');
      expect(values.program).toBe('conventional');
      expect(values.termYears).toBe(30);
      expect(values.fixed).toBe(true);
      expect(values.rate).toBe(6.5);
      expect(values.apr).toBe(6.7);
      expect(values.salesPrice).toBe(400000);
      expect(values.downPayment).toBe(80000);
      expect(values.loanAmount).toBe(320000);
    });

    it('returns Quote B defaults', () => {
      const values = getDefaultFormValues('Quote B');
      expect(values.name).toBe('Quote B');
    });

    it('generates unique IDs', () => {
      const a = getDefaultFormValues('Quote A');
      const b = getDefaultFormValues('Quote B');
      expect(a.id).not.toBe(b.id);
    });
  });
});
