'use client';

import { Award } from 'lucide-react';
import type { Winner } from '@/analysis';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

/**
 * Format a number as currency.
 */
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Badge type for comparison metrics.
 */
export type ComparisonBadgeType = 'payment' | 'cashToClose';

interface ComparisonBadgeProps {
  /** The type of comparison badge */
  type: ComparisonBadgeType;
  /** Which quote this badge is for */
  quote: 'A' | 'B';
  /** Which quote wins for this metric */
  winner: Winner;
  /** The difference in value between quotes */
  difference: number;
  /** The winning value */
  value: number;
}

/**
 * ComparisonBadge component displays a badge indicating if a quote
 * is better for a given metric (payment or cash-to-close).
 *
 * Shows:
 * - "Best" badge with checkmark when this quote wins
 * - Amount saved compared to the other quote on hover
 */
export function ComparisonBadge({
  type,
  quote,
  winner,
  difference,
  value,
}: ComparisonBadgeProps) {
  // Only show badge if this quote is the winner
  const isWinner = winner === quote;
  const isTie = winner === 'tie';

  if (!isWinner && !isTie) {
    return null;
  }

  const label = type === 'payment' ? 'Best Payment' : 'Best Cash to Close';
  const tooltipContent =
    isTie
      ? type === 'payment'
        ? 'Both quotes have the same monthly payment'
        : 'Both quotes have the same cash to close'
      : type === 'payment'
        ? `${formatCurrency(difference)} lower monthly payment`
        : `${formatCurrency(difference)} lower cash to close`;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant={isTie ? 'secondary' : 'default'}
          className="gap-1"
          data-testid={`comparison-badge-${type.toLowerCase()}-${quote.toLowerCase()}`}
        >
          <Award className="h-3 w-3" />
          {isTie ? 'Tied' : label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        <p>{tooltipContent}</p>
      </TooltipContent>
    </Tooltip>
  );
}

interface ComparisonBadgesProps {
  /** Which quote these badges are for */
  quote: 'A' | 'B';
  /** Winner for payment comparison */
  paymentWinner: Winner;
  /** Payment difference between quotes */
  paymentDifference: number;
  /** Payment value for this quote */
  paymentValue: number;
  /** Winner for cash-to-close comparison */
  cashToCloseWinner: Winner;
  /** Cash-to-close difference between quotes */
  cashToCloseDifference: number;
  /** Cash-to-close value for this quote */
  cashToCloseValue: number;
}

/**
 * ComparisonBadges component displays both payment and cash-to-close badges
 * for a single quote.
 */
export function ComparisonBadges({
  quote,
  paymentWinner,
  paymentDifference,
  paymentValue,
  cashToCloseWinner,
  cashToCloseDifference,
  cashToCloseValue,
}: ComparisonBadgesProps) {
  const showPaymentBadge = paymentWinner === quote || paymentWinner === 'tie';
  const showCashToCloseBadge =
    cashToCloseWinner === quote || cashToCloseWinner === 'tie';

  if (!showPaymentBadge && !showCashToCloseBadge) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2" data-testid={`comparison-badges-${quote.toLowerCase()}`}>
      {showPaymentBadge && (
        <ComparisonBadge
          type="payment"
          quote={quote}
          winner={paymentWinner}
          difference={paymentDifference}
          value={paymentValue}
        />
      )}
      {showCashToCloseBadge && (
        <ComparisonBadge
          type="cashToClose"
          quote={quote}
          winner={cashToCloseWinner}
          difference={cashToCloseDifference}
          value={cashToCloseValue}
        />
      )}
    </div>
  );
}
