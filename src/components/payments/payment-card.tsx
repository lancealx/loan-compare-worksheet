'use client';

import { useMemo } from 'react';
import { Info } from 'lucide-react';
import type { Quote } from '@/domain/types';
import {
  monthlyPayment,
  piti,
  getBuydownDisplayPhases,
  computeBuydownSchedule,
} from '@/finance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format a rate as a percentage with decimals.
 */
function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(3)}%`;
}

/**
 * Default estimated values for PITI calculation when not provided.
 * These are rough industry estimates for illustration purposes.
 */
const DEFAULT_TAX_RATE = 0.0125; // 1.25% annual property tax rate
const DEFAULT_INSURANCE_RATE = 0.0035; // 0.35% annual insurance rate

interface PaymentCardProps {
  /** The quote to display payment information for */
  quote: Quote;
  /** Custom monthly property tax (optional, will estimate if not provided) */
  monthlyTax?: number;
  /** Custom monthly insurance (optional, will estimate if not provided) */
  monthlyInsurance?: number;
  /** Whether the card is in read-only mode */
  readOnly?: boolean;
}

/**
 * Info tooltip component for explaining assumptions.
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

/**
 * PaymentCard component displays P&I, PITI, and buydown schedule for a quote.
 *
 * Features:
 * - Monthly P&I payment display
 * - Estimated PITI (incl. HOA) with assumptions tooltip
 * - Buydown schedule table showing rate/payment progression
 * - Currency and percent formatting
 */
export function PaymentCard({
  quote,
  monthlyTax,
  monthlyInsurance,
  readOnly = false,
}: PaymentCardProps) {
  const termMonths = quote.termYears * 12;

  // Calculate base P&I payment
  const basePAndI = useMemo(
    () => monthlyPayment(quote.loanAmount, quote.rate, termMonths),
    [quote.loanAmount, quote.rate, termMonths]
  );

  // Estimate tax and insurance if not provided
  const estimatedMonthlyTax = useMemo(() => {
    if (monthlyTax !== undefined) return monthlyTax;
    // Use sales price if available, otherwise loan amount
    const propertyValue = quote.salesPrice ?? quote.loanAmount;
    return (propertyValue * DEFAULT_TAX_RATE) / 12;
  }, [monthlyTax, quote.salesPrice, quote.loanAmount]);

  const estimatedMonthlyInsurance = useMemo(() => {
    if (monthlyInsurance !== undefined) return monthlyInsurance;
    // Use sales price if available, otherwise loan amount
    const propertyValue = quote.salesPrice ?? quote.loanAmount;
    return (propertyValue * DEFAULT_INSURANCE_RATE) / 12;
  }, [monthlyInsurance, quote.salesPrice, quote.loanAmount]);

  // Calculate PITI
  const totalPITI = useMemo(
    () =>
      piti({
        pAndI: basePAndI,
        monthlyTax: estimatedMonthlyTax,
        monthlyInsurance: estimatedMonthlyInsurance,
        hoaMonthly: quote.hoaMonthly,
      }),
    [basePAndI, estimatedMonthlyTax, estimatedMonthlyInsurance, quote.hoaMonthly]
  );

  // Get buydown display phases
  const buydownPhases = useMemo(() => {
    return getBuydownDisplayPhases({
      baseRate: quote.rate,
      buydownType: quote.buydown,
      termMonths,
      principal: quote.loanAmount,
    });
  }, [quote.rate, quote.buydown, termMonths, quote.loanAmount]);

  // Get total buydown subsidy
  const buydownSubsidy = useMemo(() => {
    const schedule = computeBuydownSchedule({
      baseRate: quote.rate,
      buydownType: quote.buydown,
      termMonths,
      principal: quote.loanAmount,
    });
    return schedule.totalSubsidy;
  }, [quote.rate, quote.buydown, termMonths, quote.loanAmount]);

  const hasBuydown = quote.buydown !== 'none';

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center">
          Payment Summary
          <InfoTooltip content="Monthly payment estimates based on the loan terms. PITI includes estimated property taxes and insurance." />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {/* P&I and PITI Display */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1" data-testid="pandi-section">
            <div className="text-muted-foreground flex items-center text-sm">
              Monthly P&I
              <InfoTooltip content="Principal and Interest only. Does not include taxes, insurance, or HOA." />
            </div>
            <p className="text-2xl font-bold" data-testid="pandi-amount">
              {formatCurrency(basePAndI)}
            </p>
          </div>
          <div className="space-y-1" data-testid="piti-section">
            <div className="text-muted-foreground flex items-center text-sm">
              Est. Monthly PITI
              <InfoTooltip
                content={`Estimated total monthly payment including taxes (${formatCurrency(estimatedMonthlyTax)}), insurance (${formatCurrency(estimatedMonthlyInsurance)})${quote.hoaMonthly ? `, and HOA (${formatCurrency(quote.hoaMonthly)})` : ''}. Actual amounts may vary.`}
              />
            </div>
            <p className="text-2xl font-bold" data-testid="piti-amount">
              {formatCurrency(totalPITI)}
            </p>
          </div>
        </div>

        {/* Buydown Schedule */}
        <div className="space-y-2" data-testid="buydown-section">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <h3 className="text-sm font-semibold">
                {hasBuydown
                  ? `${quote.buydown} Buydown Schedule`
                  : 'Payment Schedule'}
              </h3>
              <InfoTooltip
                content={
                  hasBuydown
                    ? `A ${quote.buydown} buydown temporarily reduces your interest rate, resulting in lower payments during the initial years. The buydown subsidy cost is ${formatCurrency(buydownSubsidy)}.`
                    : 'Your payment remains constant throughout the loan term (assuming a fixed-rate mortgage).'
                }
              />
            </div>
            {hasBuydown && (
              <span
                className="text-muted-foreground text-sm"
                data-testid="buydown-subsidy"
              >
                Subsidy: {formatCurrency(buydownSubsidy)}
              </span>
            )}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead className="text-right">Rate</TableHead>
                <TableHead className="text-right">Payment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {buydownPhases.map((phase, index) => (
                <TableRow key={index} data-testid={`buydown-row-${index}`}>
                  <TableCell className="font-medium">{phase.years}</TableCell>
                  <TableCell className="text-right">
                    {formatPercent(phase.rate)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(phase.payment)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
