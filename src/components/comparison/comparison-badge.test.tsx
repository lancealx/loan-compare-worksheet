import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ComparisonBadge, ComparisonBadges } from './comparison-badge';

describe('ComparisonBadge', () => {
  describe('rendering', () => {
    it('renders badge when quote is the winner', () => {
      render(
        <ComparisonBadge
          type="payment"
          quote="A"
          winner="A"
          difference={500}
          value={2000}
        />
      );

      expect(screen.getByTestId('comparison-badge-payment-a')).toBeInTheDocument();
      expect(screen.getByText('Best Payment')).toBeInTheDocument();
    });

    it('does not render badge when quote is not the winner', () => {
      render(
        <ComparisonBadge
          type="payment"
          quote="A"
          winner="B"
          difference={500}
          value={2000}
        />
      );

      expect(screen.queryByTestId('comparison-badge-payment-a')).not.toBeInTheDocument();
    });

    it('renders tied badge when winner is tie', () => {
      render(
        <ComparisonBadge
          type="payment"
          quote="A"
          winner="tie"
          difference={0}
          value={2000}
        />
      );

      expect(screen.getByTestId('comparison-badge-payment-a')).toBeInTheDocument();
      expect(screen.getByText('Tied')).toBeInTheDocument();
    });
  });

  describe('badge types', () => {
    it('shows Best Payment label for payment type', () => {
      render(
        <ComparisonBadge
          type="payment"
          quote="A"
          winner="A"
          difference={200}
          value={2000}
        />
      );

      expect(screen.getByText('Best Payment')).toBeInTheDocument();
    });

    it('shows Best Cash to Close label for cashToClose type', () => {
      render(
        <ComparisonBadge
          type="cashToClose"
          quote="B"
          winner="B"
          difference={5000}
          value={50000}
        />
      );

      expect(screen.getByText('Best Cash to Close')).toBeInTheDocument();
    });
  });

  describe('Quote B badges', () => {
    it('renders badge for Quote B winner', () => {
      render(
        <ComparisonBadge
          type="cashToClose"
          quote="B"
          winner="B"
          difference={10000}
          value={40000}
        />
      );

      expect(screen.getByTestId('comparison-badge-cashtoclose-b')).toBeInTheDocument();
      expect(screen.getByText('Best Cash to Close')).toBeInTheDocument();
    });

    it('does not render Quote B badge when A wins', () => {
      render(
        <ComparisonBadge
          type="payment"
          quote="B"
          winner="A"
          difference={300}
          value={2500}
        />
      );

      expect(screen.queryByTestId('comparison-badge-payment-b')).not.toBeInTheDocument();
    });
  });
});

describe('ComparisonBadges', () => {
  describe('rendering', () => {
    it('renders both badges when quote wins both', () => {
      render(
        <ComparisonBadges
          quote="A"
          paymentWinner="A"
          paymentDifference={200}
          paymentValue={2000}
          cashToCloseWinner="A"
          cashToCloseDifference={5000}
          cashToCloseValue={50000}
        />
      );

      expect(screen.getByTestId('comparison-badges-a')).toBeInTheDocument();
      expect(screen.getByText('Best Payment')).toBeInTheDocument();
      expect(screen.getByText('Best Cash to Close')).toBeInTheDocument();
    });

    it('renders only payment badge when quote wins payment only', () => {
      render(
        <ComparisonBadges
          quote="A"
          paymentWinner="A"
          paymentDifference={200}
          paymentValue={2000}
          cashToCloseWinner="B"
          cashToCloseDifference={5000}
          cashToCloseValue={55000}
        />
      );

      expect(screen.getByText('Best Payment')).toBeInTheDocument();
      expect(screen.queryByText('Best Cash to Close')).not.toBeInTheDocument();
    });

    it('renders only cash-to-close badge when quote wins cash-to-close only', () => {
      render(
        <ComparisonBadges
          quote="B"
          paymentWinner="A"
          paymentDifference={200}
          paymentValue={2200}
          cashToCloseWinner="B"
          cashToCloseDifference={5000}
          cashToCloseValue={45000}
        />
      );

      expect(screen.queryByText('Best Payment')).not.toBeInTheDocument();
      expect(screen.getByText('Best Cash to Close')).toBeInTheDocument();
    });

    it('returns null when quote wins neither', () => {
      const { container } = render(
        <ComparisonBadges
          quote="A"
          paymentWinner="B"
          paymentDifference={200}
          paymentValue={2200}
          cashToCloseWinner="B"
          cashToCloseDifference={5000}
          cashToCloseValue={55000}
        />
      );

      expect(container.firstChild).toBeNull();
    });
  });

  describe('ties', () => {
    it('shows tied badges for both when tied', () => {
      render(
        <ComparisonBadges
          quote="A"
          paymentWinner="tie"
          paymentDifference={0}
          paymentValue={2000}
          cashToCloseWinner="tie"
          cashToCloseDifference={0}
          cashToCloseValue={50000}
        />
      );

      const tiedBadges = screen.getAllByText('Tied');
      expect(tiedBadges).toHaveLength(2);
    });

    it('shows tied payment badge alongside cash-to-close winner', () => {
      render(
        <ComparisonBadges
          quote="A"
          paymentWinner="tie"
          paymentDifference={0}
          paymentValue={2000}
          cashToCloseWinner="A"
          cashToCloseDifference={5000}
          cashToCloseValue={50000}
        />
      );

      expect(screen.getByText('Tied')).toBeInTheDocument();
      expect(screen.getByText('Best Cash to Close')).toBeInTheDocument();
    });
  });

  describe('testids', () => {
    it('uses correct testids for Quote A', () => {
      render(
        <ComparisonBadges
          quote="A"
          paymentWinner="A"
          paymentDifference={200}
          paymentValue={2000}
          cashToCloseWinner="A"
          cashToCloseDifference={5000}
          cashToCloseValue={50000}
        />
      );

      expect(screen.getByTestId('comparison-badges-a')).toBeInTheDocument();
      expect(screen.getByTestId('comparison-badge-payment-a')).toBeInTheDocument();
      expect(screen.getByTestId('comparison-badge-cashtoclose-a')).toBeInTheDocument();
    });

    it('uses correct testids for Quote B', () => {
      render(
        <ComparisonBadges
          quote="B"
          paymentWinner="B"
          paymentDifference={200}
          paymentValue={2000}
          cashToCloseWinner="B"
          cashToCloseDifference={5000}
          cashToCloseValue={50000}
        />
      );

      expect(screen.getByTestId('comparison-badges-b')).toBeInTheDocument();
      expect(screen.getByTestId('comparison-badge-payment-b')).toBeInTheDocument();
      expect(screen.getByTestId('comparison-badge-cashtoclose-b')).toBeInTheDocument();
    });
  });
});
