'use client';

import { Info, TrendingUp, DollarSign, Clock } from 'lucide-react';
import type { ComparisonAnalysis } from '@/analysis';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
 * Format a number as currency with cents.
 */
function formatCurrencyWithCents(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format months as years and months for display.
 */
function formatDuration(months: number): string {
  if (months < 12) {
    return months === 1 ? '1 month' : `${months} months`;
  }

  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;

  if (remainingMonths === 0) {
    return years === 1 ? '1 year' : `${years} years`;
  }

  const yearPart = years === 1 ? '1 year' : `${years} years`;
  const monthPart = remainingMonths === 1 ? '1 month' : `${remainingMonths} months`;

  return `${yearPart}, ${monthPart}`;
}

/**
 * Info tooltip component.
 */
function InfoTooltip({ content }: { content: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full"
          aria-label="More information"
        >
          <Info className="text-muted-foreground h-3.5 w-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p>{content}</p>
      </TooltipContent>
    </Tooltip>
  );
}

interface BreakEvenAnalysisProps {
  /** The comparison analysis result */
  analysis: ComparisonAnalysis;
}

/**
 * BreakEvenAnalysis component displays the break-even analysis
 * between two quotes, including explanation text.
 *
 * Shows:
 * - Summary statistics (payment difference, upfront difference)
 * - Break-even time (if applicable)
 * - Plain language explanation
 */
export function BreakEvenAnalysis({ analysis }: BreakEvenAnalysisProps) {
  const {
    betterPayment,
    betterCashToClose,
    breakEven,
    explanation,
    pitiA,
    pitiB,
    cashToCloseA,
    cashToCloseB,
  } = analysis;

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center">
          Quote Comparison Analysis
          <InfoTooltip content="Analysis comparing the two quotes based on monthly payment and upfront costs." />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {/* Summary Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          {/* Monthly Payment Comparison */}
          <div className="space-y-1" data-testid="payment-comparison">
            <div className="text-muted-foreground flex items-center text-sm">
              <DollarSign className="mr-1 h-4 w-4" />
              Monthly PITI
            </div>
            <div className="space-y-0.5">
              <p className="text-sm">
                Quote A:{' '}
                <span className="font-semibold" data-testid="piti-a">
                  {formatCurrencyWithCents(pitiA.piti)}
                </span>
              </p>
              <p className="text-sm">
                Quote B:{' '}
                <span className="font-semibold" data-testid="piti-b">
                  {formatCurrencyWithCents(pitiB.piti)}
                </span>
              </p>
              {betterPayment.winner !== 'tie' && (
                <p className="text-muted-foreground text-xs" data-testid="payment-diff">
                  Difference: {formatCurrency(betterPayment.difference)}/mo
                </p>
              )}
            </div>
          </div>

          {/* Cash to Close Comparison */}
          <div className="space-y-1" data-testid="cash-to-close-comparison">
            <div className="text-muted-foreground flex items-center text-sm">
              <TrendingUp className="mr-1 h-4 w-4" />
              Cash to Close
            </div>
            <div className="space-y-0.5">
              <p className="text-sm">
                Quote A:{' '}
                <span className="font-semibold" data-testid="cash-to-close-a">
                  {formatCurrency(cashToCloseA)}
                </span>
              </p>
              <p className="text-sm">
                Quote B:{' '}
                <span className="font-semibold" data-testid="cash-to-close-b">
                  {formatCurrency(cashToCloseB)}
                </span>
              </p>
              {betterCashToClose.winner !== 'tie' && (
                <p className="text-muted-foreground text-xs" data-testid="cash-to-close-diff">
                  Difference: {formatCurrency(betterCashToClose.difference)}
                </p>
              )}
            </div>
          </div>

          {/* Break-even Time */}
          <div className="space-y-1" data-testid="break-even-section">
            <div className="text-muted-foreground flex items-center text-sm">
              <Clock className="mr-1 h-4 w-4" />
              Break-even Time
              <InfoTooltip content="The time it takes for monthly savings to offset the higher upfront cost." />
            </div>
            <div>
              {breakEven.months !== null ? (
                <p className="text-2xl font-bold" data-testid="break-even-time">
                  {formatDuration(breakEven.months)}
                </p>
              ) : (
                <p
                  className="text-muted-foreground text-sm"
                  data-testid="no-break-even"
                >
                  {breakEven.higherUpfrontQuote === breakEven.higherPaymentQuote
                    ? 'One quote is better in both dimensions'
                    : 'No break-even applicable'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Explanation */}
        <div className="border-t pt-4" data-testid="explanation-section">
          <h3 className="mb-2 text-sm font-semibold">Summary</h3>
          <p className="text-muted-foreground text-sm" data-testid="explanation">
            {explanation}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
