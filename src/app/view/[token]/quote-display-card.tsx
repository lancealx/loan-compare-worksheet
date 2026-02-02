'use client';

/**
 * Read-only quote display card component.
 * Shows quote details in a non-editable format for customer view.
 */

import { Fragment } from 'react';
import { Info } from 'lucide-react';
import type { Quote, LoanProgram } from '@/domain/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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
 * Format a rate as a percentage.
 */
function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(3)}%`;
}

/**
 * Format loan program for display.
 */
function formatProgram(program: LoanProgram): string {
  if (typeof program === 'string') {
    return program.toUpperCase();
  }
  return program.code;
}

/**
 * Format transaction type for display.
 */
function formatTransactionType(type: Quote['transactionType']): string {
  switch (type) {
    case 'purchase':
      return 'Purchase';
    case 'refinance':
      return 'Refinance';
    case 'cashOutRefi':
      return 'Cash-Out Refinance';
    default:
      return type;
  }
}

/**
 * Format buydown type for display.
 */
function formatBuydown(buydown: Quote['buydown']): string {
  if (buydown === 'none') {
    return 'None';
  }
  return buydown;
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

interface QuoteDisplayCardProps {
  /** The quote to display */
  quote: Quote;
}

/**
 * QuoteDisplayCard displays quote details in a read-only format.
 *
 * Shows:
 * - Rate and APR prominently
 * - Loan details (program, term, type)
 * - Transaction details (sales price, down payment, loan amount)
 * - Fee breakdown by category
 */
export function QuoteDisplayCard({ quote }: QuoteDisplayCardProps) {
  // Group fees by category
  const feesByCategory = quote.fees.reduce(
    (acc, fee) => {
      const category = fee.category;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(fee);
      return acc;
    },
    {} as Record<string, typeof quote.fees>
  );

  // Calculate totals
  const totalFees = quote.fees.reduce((sum, fee) => sum + fee.amount, 0);
  const pointsCost = quote.pointsPct ? quote.loanAmount * quote.pointsPct : 0;

  return (
    <Card data-testid="quote-display-card">
      <CardHeader className="border-b">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{formatPercent(quote.rate)}</span>
            <Badge variant="secondary">Rate</Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-lg">
              {formatPercent(quote.apr)}
            </span>
            <Badge variant="outline">APR</Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {/* Loan Details */}
        <div>
          <h3 className="mb-3 flex items-center text-sm font-semibold">
            Loan Details
            <InfoTooltip content="Basic information about the loan program and terms." />
          </h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Program</span>
              <p className="font-medium">{formatProgram(quote.program)}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Term</span>
              <p className="font-medium">{quote.termYears} years</p>
            </div>
            <div>
              <span className="text-muted-foreground">Type</span>
              <p className="font-medium">{quote.fixed ? 'Fixed' : 'Adjustable'}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Transaction</span>
              <p className="font-medium">{formatTransactionType(quote.transactionType)}</p>
            </div>
          </div>
        </div>

        {/* Transaction Details */}
        <div>
          <h3 className="mb-3 flex items-center text-sm font-semibold">
            Transaction Details
            <InfoTooltip content="Property price, down payment, and loan amount information." />
          </h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {quote.salesPrice !== undefined && (
              <div>
                <span className="text-muted-foreground">Sales Price</span>
                <p className="font-medium">{formatCurrency(quote.salesPrice)}</p>
              </div>
            )}
            {quote.downPayment !== undefined && (
              <div>
                <span className="text-muted-foreground">Down Payment</span>
                <p className="font-medium">{formatCurrency(quote.downPayment)}</p>
              </div>
            )}
            <div>
              <span className="text-muted-foreground">Loan Amount</span>
              <p className="font-medium">{formatCurrency(quote.loanAmount)}</p>
            </div>
            {quote.debtPayoff !== undefined && quote.debtPayoff > 0 && (
              <div>
                <span className="text-muted-foreground">Debt Payoff</span>
                <p className="font-medium">{formatCurrency(quote.debtPayoff)}</p>
              </div>
            )}
          </div>
        </div>

        {/* Additional Details */}
        <div>
          <h3 className="mb-3 flex items-center text-sm font-semibold">
            Additional Details
            <InfoTooltip content="Points, buydown, and other loan features." />
          </h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Points</span>
              <p className="font-medium">
                {quote.pointsPct !== undefined && quote.pointsPct > 0
                  ? `${(quote.pointsPct * 100).toFixed(2)}% (${formatCurrency(pointsCost)})`
                  : 'None'}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Buydown</span>
              <p className="font-medium">{formatBuydown(quote.buydown)}</p>
            </div>
            {quote.hoaMonthly !== undefined && quote.hoaMonthly > 0 && (
              <div>
                <span className="text-muted-foreground">Monthly HOA</span>
                <p className="font-medium">{formatCurrency(quote.hoaMonthly)}</p>
              </div>
            )}
            {quote.sellerConcessions && quote.sellerConcessions.requested > 0 && (
              <div>
                <span className="text-muted-foreground">Seller Concessions</span>
                <p className="font-medium">
                  {formatCurrency(quote.sellerConcessions.requested)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Fee Breakdown */}
        {quote.fees.length > 0 && (
          <div>
            <h3 className="mb-3 flex items-center text-sm font-semibold">
              Fee Breakdown
              <InfoTooltip content="Itemized closing costs and prepaid items." />
            </h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(feesByCategory).map(([category, fees]) => (
                  <Fragment key={category}>
                    <TableRow className="bg-muted/50">
                      <TableCell colSpan={2} className="font-medium capitalize">
                        {category.replace(/([A-Z])/g, ' $1').trim()}
                      </TableCell>
                    </TableRow>
                    {fees.map((fee) => (
                      <TableRow key={fee.id}>
                        <TableCell className="pl-6">{fee.label}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(fee.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
                <TableRow className="font-semibold">
                  <TableCell>Total Fees</TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(totalFees)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
