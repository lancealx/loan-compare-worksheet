import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FeeEditor } from './fee-editor';
import type { FeeLine } from '@/domain/types';

describe('FeeEditor', () => {
  const sampleFees: FeeLine[] = [
    {
      id: 'fee-1',
      label: 'Origination Fee',
      amount: 1000,
      category: 'closingCosts',
      editable: true,
    },
    {
      id: 'fee-2',
      label: 'Appraisal Fee',
      amount: 500,
      category: 'closingCosts',
      editable: true,
    },
    {
      id: 'fee-3',
      label: 'Property Taxes',
      amount: 2400,
      category: 'prepaids',
      editable: true,
    },
    {
      id: 'fee-4',
      label: 'Settlement Fee',
      amount: 750,
      category: 'attorney',
      editable: true,
    },
    {
      id: 'fee-5',
      label: 'Survey Fee',
      amount: 300,
      category: 'other',
      editable: true,
    },
  ];

  describe('rendering', () => {
    it('renders all category sections', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      expect(screen.getByTestId('fee-section-closingCosts')).toBeInTheDocument();
      expect(screen.getByTestId('fee-section-prepaids')).toBeInTheDocument();
      expect(screen.getByTestId('fee-section-attorney')).toBeInTheDocument();
      expect(screen.getByTestId('fee-section-other')).toBeInTheDocument();
    });

    it('renders category labels and descriptions', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      expect(screen.getByText('Closing Costs')).toBeInTheDocument();
      expect(screen.getByText('Lender and third-party fees')).toBeInTheDocument();
      expect(screen.getByText('Prepaids')).toBeInTheDocument();
      expect(screen.getByText('Taxes, insurance, and prepaid interest')).toBeInTheDocument();
      expect(screen.getByText('Attorney Fees')).toBeInTheDocument();
      expect(screen.getByText('Other Fees')).toBeInTheDocument();
    });

    it('renders fee lines in correct categories', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      const closingCostsSection = screen.getByTestId('fee-section-closingCosts');
      expect(within(closingCostsSection).getByDisplayValue('Origination Fee')).toBeInTheDocument();
      expect(within(closingCostsSection).getByDisplayValue('Appraisal Fee')).toBeInTheDocument();

      const prepaidsSection = screen.getByTestId('fee-section-prepaids');
      expect(within(prepaidsSection).getByDisplayValue('Property Taxes')).toBeInTheDocument();
    });

    it('renders grand total', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      const grandTotal = screen.getByTestId('grand-total');
      // 1000 + 500 + 2400 + 750 + 300 = 4950
      expect(grandTotal).toHaveTextContent('$4,950.00');
    });

    it('renders category totals', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      // Closing costs: 1000 + 500 = 1500
      const closingCostsSection = screen.getByTestId('fee-section-closingCosts');
      expect(within(closingCostsSection).getByText('$1,500.00')).toBeInTheDocument();

      // Prepaids: 2400
      const prepaidsSection = screen.getByTestId('fee-section-prepaids');
      expect(within(prepaidsSection).getByText('$2,400.00')).toBeInTheDocument();
    });

    it('renders empty state for categories with no fees', () => {
      const feesWithEmptyCategory: FeeLine[] = [
        {
          id: 'fee-1',
          label: 'Appraisal Fee',
          amount: 500,
          category: 'closingCosts',
          editable: true,
        },
      ];

      render(<FeeEditor fees={feesWithEmptyCategory} onChange={() => {}} />);

      const attorneySection = screen.getByTestId('fee-section-attorney');
      expect(within(attorneySection).getByText('No fees in this category')).toBeInTheDocument();
    });
  });

  describe('editing fees', () => {
    it('updates fee label on blur', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const labelInput = screen.getByDisplayValue('Origination Fee');
      await user.clear(labelInput);
      await user.type(labelInput, 'Loan Origination Fee');
      await user.tab(); // blur

      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'fee-1',
            label: 'Loan Origination Fee',
          }),
        ])
      );
    });

    it('updates fee amount on blur', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const amountInput = screen.getByLabelText('Amount for Origination Fee');
      await user.clear(amountInput);
      await user.type(amountInput, '1500');
      await user.tab(); // blur

      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'fee-1',
            amount: 1500,
          }),
        ])
      );
    });

    it('parses currency input with symbols', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const amountInput = screen.getByLabelText('Amount for Origination Fee');
      await user.clear(amountInput);
      await user.type(amountInput, '$1,250.50');
      await user.tab(); // blur

      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'fee-1',
            amount: 1250.50,
          }),
        ])
      );
    });

    it('handles invalid amount input as zero', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const amountInput = screen.getByLabelText('Amount for Origination Fee');
      await user.clear(amountInput);
      await user.type(amountInput, 'invalid');
      await user.tab(); // blur

      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'fee-1',
            amount: 0,
          }),
        ])
      );
    });
  });

  describe('adding fees', () => {
    it('adds a new fee when clicking Add Fee button', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const addButton = screen.getByRole('button', { name: /add closing costs fee/i });
      await user.click(addButton);

      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          ...sampleFees,
          expect.objectContaining({
            label: '',
            amount: 0,
            category: 'closingCosts',
            editable: true,
          }),
        ])
      );
    });

    it('adds fee to correct category', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const addButton = screen.getByRole('button', { name: /add attorney fees fee/i });
      await user.click(addButton);

      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            category: 'attorney',
          }),
        ])
      );
    });

    it('generates unique ID for new fee', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const addButton = screen.getByRole('button', { name: /add closing costs fee/i });
      await user.click(addButton);

      const addedFee = onChange.mock.calls[0][0].find(
        (fee: FeeLine) => fee.label === '' && fee.amount === 0
      );
      expect(addedFee.id).toBeDefined();
      expect(addedFee.id).not.toBe('fee-1');
    });
  });

  describe('deleting fees', () => {
    it('removes fee when clicking delete button', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<FeeEditor fees={sampleFees} onChange={onChange} />);

      const deleteButton = screen.getByRole('button', { name: /delete origination fee/i });
      await user.click(deleteButton);

      expect(onChange).toHaveBeenCalledWith(
        expect.not.arrayContaining([
          expect.objectContaining({ id: 'fee-1' }),
        ])
      );
      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: 'fee-2' }),
          expect.objectContaining({ id: 'fee-3' }),
        ])
      );
    });

    it('updates grand total after deletion', async () => {
      const user = userEvent.setup();
      let currentFees = [...sampleFees];
      const onChange = vi.fn((newFees) => {
        currentFees = newFees;
      });

      const { rerender } = render(<FeeEditor fees={currentFees} onChange={onChange} />);

      // Initial total is $4,950.00
      expect(screen.getByTestId('grand-total')).toHaveTextContent('$4,950.00');

      const deleteButton = screen.getByRole('button', { name: /delete origination fee/i });
      await user.click(deleteButton);

      rerender(<FeeEditor fees={currentFees} onChange={onChange} />);

      // After removing $1000 fee, total should be $3,950.00
      expect(screen.getByTestId('grand-total')).toHaveTextContent('$3,950.00');
    });
  });

  describe('read-only mode', () => {
    it('hides delete buttons in read-only mode', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} readOnly />);

      expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    });

    it('hides add fee buttons in read-only mode', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} readOnly />);

      expect(screen.queryByRole('button', { name: /add.*fee/i })).not.toBeInTheDocument();
    });

    it('displays fee values as text instead of inputs in read-only mode', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} readOnly />);

      // In read-only mode, values should be displayed as text, not inputs
      expect(screen.queryByDisplayValue('Origination Fee')).not.toBeInTheDocument();
      expect(screen.getByText('Origination Fee')).toBeInTheDocument();
    });
  });

  describe('non-editable fees', () => {
    it('displays non-editable fees as text', () => {
      const feesWithNonEditable: FeeLine[] = [
        {
          id: 'fee-1',
          label: 'Required Fee',
          amount: 500,
          category: 'closingCosts',
          editable: false,
        },
      ];

      render(<FeeEditor fees={feesWithNonEditable} onChange={() => {}} />);

      expect(screen.queryByDisplayValue('Required Fee')).not.toBeInTheDocument();
      expect(screen.getByText('Required Fee')).toBeInTheDocument();
    });

    it('hides delete button for non-editable fees', () => {
      const feesWithNonEditable: FeeLine[] = [
        {
          id: 'fee-1',
          label: 'Required Fee',
          amount: 500,
          category: 'closingCosts',
          editable: false,
        },
      ];

      render(<FeeEditor fees={feesWithNonEditable} onChange={() => {}} />);

      expect(screen.queryByRole('button', { name: /delete required fee/i })).not.toBeInTheDocument();
    });
  });

  describe('deterministic ordering', () => {
    it('maintains fee order within categories', () => {
      const orderedFees: FeeLine[] = [
        { id: 'a', label: 'First', amount: 100, category: 'closingCosts', editable: true },
        { id: 'b', label: 'Second', amount: 200, category: 'closingCosts', editable: true },
        { id: 'c', label: 'Third', amount: 300, category: 'closingCosts', editable: true },
      ];

      render(<FeeEditor fees={orderedFees} onChange={() => {}} />);

      const closingCostsSection = screen.getByTestId('fee-section-closingCosts');
      const inputs = within(closingCostsSection).getAllByRole('textbox');

      // Label inputs are at positions 0, 2, 4 (alternating with amount inputs)
      expect(inputs[0]).toHaveValue('First');
      expect(inputs[2]).toHaveValue('Second');
      expect(inputs[4]).toHaveValue('Third');
    });

    it('appends new fees at the end', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const existingFees: FeeLine[] = [
        { id: 'a', label: 'Existing Fee', amount: 100, category: 'closingCosts', editable: true },
      ];

      render(<FeeEditor fees={existingFees} onChange={onChange} />);

      const addButton = screen.getByRole('button', { name: /add closing costs fee/i });
      await user.click(addButton);

      const result = onChange.mock.calls[0][0];
      expect(result.length).toBe(2);
      expect(result[0].id).toBe('a');
      expect(result[0].label).toBe('Existing Fee');
      expect(result[1].label).toBe('');
    });
  });

  describe('totals calculation', () => {
    it('calculates grand total correctly', () => {
      const fees: FeeLine[] = [
        { id: '1', label: 'Fee 1', amount: 100.5, category: 'closingCosts', editable: true },
        { id: '2', label: 'Fee 2', amount: 200.25, category: 'prepaids', editable: true },
        { id: '3', label: 'Fee 3', amount: 50.75, category: 'attorney', editable: true },
      ];

      render(<FeeEditor fees={fees} onChange={() => {}} />);

      const grandTotal = screen.getByTestId('grand-total');
      expect(grandTotal).toHaveTextContent('$351.50');
    });

    it('shows zero grand total for empty fees', () => {
      render(<FeeEditor fees={[]} onChange={() => {}} />);

      const grandTotal = screen.getByTestId('grand-total');
      expect(grandTotal).toHaveTextContent('$0.00');
    });

    it('shows zero category total for empty category', () => {
      render(<FeeEditor fees={[]} onChange={() => {}} />);

      const closingCostsSection = screen.getByTestId('fee-section-closingCosts');
      expect(within(closingCostsSection).getByText('$0.00')).toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('has accessible table structure', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      // Each category section should have a table
      const tables = screen.getAllByRole('table');
      expect(tables.length).toBe(4); // 4 categories

      // Tables should have column headers
      expect(screen.getAllByRole('columnheader', { name: 'Description' })).toHaveLength(4);
      expect(screen.getAllByRole('columnheader', { name: 'Amount' })).toHaveLength(4);
    });

    it('has accessible labels for inputs', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      expect(screen.getByLabelText('Fee label for Origination Fee')).toBeInTheDocument();
      expect(screen.getByLabelText('Amount for Origination Fee')).toBeInTheDocument();
    });

    it('has accessible labels for delete buttons', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      expect(screen.getByRole('button', { name: 'Delete Origination Fee' })).toBeInTheDocument();
    });

    it('has accessible labels for add buttons', () => {
      render(<FeeEditor fees={sampleFees} onChange={() => {}} />);

      expect(screen.getByRole('button', { name: 'Add closing costs fee' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add prepaids fee' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add attorney fees fee' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add other fees fee' })).toBeInTheDocument();
    });
  });

  describe('real-world scenarios', () => {
    it('handles typical purchase transaction fees', () => {
      const purchaseFees: FeeLine[] = [
        { id: '1', label: 'Origination Fee', amount: 1500, category: 'closingCosts', editable: true },
        { id: '2', label: 'Appraisal Fee', amount: 550, category: 'closingCosts', editable: true },
        { id: '3', label: 'Credit Report', amount: 50, category: 'closingCosts', editable: true },
        { id: '4', label: 'Title Insurance', amount: 1200, category: 'closingCosts', editable: true },
        { id: '5', label: 'Recording Fees', amount: 175, category: 'closingCosts', editable: true },
        { id: '6', label: 'Property Taxes (6 months)', amount: 3000, category: 'prepaids', editable: true },
        { id: '7', label: 'Homeowners Insurance (12 months)', amount: 1800, category: 'prepaids', editable: true },
        { id: '8', label: 'Prepaid Interest', amount: 420, category: 'prepaids', editable: true },
        { id: '9', label: 'Settlement Fee', amount: 500, category: 'attorney', editable: true },
        { id: '10', label: 'Title Search', amount: 200, category: 'attorney', editable: true },
        { id: '11', label: 'Survey', amount: 350, category: 'other', editable: true },
      ];

      render(<FeeEditor fees={purchaseFees} onChange={() => {}} />);

      // Grand total: 1500+550+50+1200+175+3000+1800+420+500+200+350 = 9745
      expect(screen.getByTestId('grand-total')).toHaveTextContent('$9,745.00');

      // Closing costs: 3475
      const closingCostsSection = screen.getByTestId('fee-section-closingCosts');
      expect(within(closingCostsSection).getByText('$3,475.00')).toBeInTheDocument();

      // Prepaids: 5220
      const prepaidsSection = screen.getByTestId('fee-section-prepaids');
      expect(within(prepaidsSection).getByText('$5,220.00')).toBeInTheDocument();
    });

    it('handles fee modifications workflow', async () => {
      const user = userEvent.setup();
      let currentFees: FeeLine[] = [
        { id: '1', label: 'Appraisal Fee', amount: 500, category: 'closingCosts', editable: true },
      ];

      const onChange = vi.fn((newFees) => {
        currentFees = newFees;
      });

      const { rerender } = render(<FeeEditor fees={currentFees} onChange={onChange} />);

      // Initial state
      expect(screen.getByTestId('grand-total')).toHaveTextContent('$500.00');

      // Add a new fee
      const addButton = screen.getByRole('button', { name: /add closing costs fee/i });
      await user.click(addButton);

      rerender(<FeeEditor fees={currentFees} onChange={onChange} />);

      // Fill in the new fee
      const emptyLabelInput = screen.getByLabelText('Fee label for new fee');
      await user.type(emptyLabelInput, 'Credit Report');
      await user.tab();

      rerender(<FeeEditor fees={currentFees} onChange={onChange} />);

      const amountInput = screen.getByLabelText('Amount for Credit Report');
      await user.type(amountInput, '50');
      await user.tab();

      rerender(<FeeEditor fees={currentFees} onChange={onChange} />);

      // Verify the new total
      expect(screen.getByTestId('grand-total')).toHaveTextContent('$550.00');
    });
  });
});
