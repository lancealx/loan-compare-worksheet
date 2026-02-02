import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import NewQuotesPage from './page';

describe('NewQuotesPage', () => {
  it('renders the page title', () => {
    render(<NewQuotesPage />);
    expect(screen.getByText('Quote Comparison')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<NewQuotesPage />);
    expect(screen.getByText('Compare two mortgage quotes side by side')).toBeInTheDocument();
  });

  it('renders Quote A form', () => {
    render(<NewQuotesPage />);
    expect(screen.getByText('Quote A')).toBeInTheDocument();
  });

  it('renders Quote B form', () => {
    render(<NewQuotesPage />);
    expect(screen.getByText('Quote B')).toBeInTheDocument();
  });

  it('renders the comparison analysis section', () => {
    render(<NewQuotesPage />);
    expect(screen.getByText('Comparison Analysis')).toBeInTheDocument();
  });

  it('shows both quote forms with default rates', () => {
    render(<NewQuotesPage />);
    // Both quotes should show their default rates (6.500%)
    const rates = screen.getAllByText('6.500%');
    expect(rates).toHaveLength(2);
  });

  it('shows both quote forms with default APRs', () => {
    render(<NewQuotesPage />);
    const aprs = screen.getAllByText(/APR: 6.700%/);
    expect(aprs).toHaveLength(2);
  });

  it('renders transaction type selects for both quotes', () => {
    render(<NewQuotesPage />);
    const labels = screen.getAllByText('Transaction Type');
    expect(labels).toHaveLength(2);
  });

  it('renders loan program selects for both quotes', () => {
    render(<NewQuotesPage />);
    const labels = screen.getAllByText('Loan Program');
    expect(labels).toHaveLength(2);
  });
});
