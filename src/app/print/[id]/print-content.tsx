'use client';

/**
 * Print content component for PDF generation.
 * Renders the comparison scenario in a print-optimized layout.
 */

import type { ComparisonScenario, LOProfile, Quote, LoanProgram } from '@/domain/types';
import { compareQuotes } from '@/analysis';
import { monthlyPayment, piti } from '@/finance';
import { getBuydownDisplayPhases, computeBuydownSchedule } from '@/finance/buydown';
import { Fragment } from 'react';

interface PrintContentProps {
  scenario: ComparisonScenario;
  loProfile: LOProfile | null;
}

// Format helpers
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(3)}%`;
}

function formatProgram(program: LoanProgram): string {
  if (typeof program === 'string') {
    return program.toUpperCase();
  }
  return program.code;
}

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

function formatBuydown(buydown: Quote['buydown']): string {
  if (buydown === 'none') {
    return 'None';
  }
  return buydown;
}

function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
  }
  return phone;
}

/**
 * Quote section for print layout.
 */
function PrintQuoteSection({ quote, showBadges }: { quote: Quote; showBadges?: { payment?: boolean; cashToClose?: boolean } }) {
  // Calculate payment info
  const termMonths = quote.termYears * 12;
  const monthlyPI = monthlyPayment(quote.loanAmount, quote.rate, termMonths);

  // Estimate monthly tax/insurance for PITI (simple estimate)
  const monthlyTax = quote.salesPrice ? (quote.salesPrice * 0.012) / 12 : (quote.loanAmount * 0.012) / 12;
  const monthlyInsurance = quote.salesPrice ? (quote.salesPrice * 0.005) / 12 : (quote.loanAmount * 0.005) / 12;
  const totalPiti = piti({
    pAndI: monthlyPI,
    monthlyTax,
    monthlyInsurance,
    hoaMonthly: quote.hoaMonthly,
  });

  // Buydown phases
  const buydownPhases = quote.buydown !== 'none'
    ? getBuydownDisplayPhases({
        baseRate: quote.rate,
        buydownType: quote.buydown,
        principal: quote.loanAmount,
        termMonths,
      })
    : null;

  // Calculate buydown subsidy
  const buydownSubsidy = quote.buydown !== 'none'
    ? computeBuydownSchedule({
        baseRate: quote.rate,
        buydownType: quote.buydown,
        termMonths,
        principal: quote.loanAmount,
      }).totalSubsidy
    : 0;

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
    <div className="print-quote">
      {/* Header with Rate/APR */}
      <div className="mb-4 border-b-2 border-gray-800 pb-3">
        <h2 className="mb-2 text-xl font-bold">{quote.name}</h2>
        <div className="flex items-center justify-between">
          <div>
            <span className="text-3xl font-bold">{formatPercent(quote.rate)}</span>
            <span className="ml-2 text-sm text-gray-600">Rate</span>
          </div>
          <div className="text-right">
            <span className="text-xl text-gray-700">{formatPercent(quote.apr)}</span>
            <span className="ml-2 text-sm text-gray-600">APR</span>
          </div>
        </div>
        {/* Badges */}
        {showBadges && (
          <div className="mt-2 flex gap-2">
            {showBadges.payment && (
              <span className="rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-800">
                Best Payment
              </span>
            )}
            {showBadges.cashToClose && (
              <span className="rounded bg-blue-100 px-2 py-1 text-xs font-medium text-blue-800">
                Best Cash to Close
              </span>
            )}
          </div>
        )}
      </div>

      {/* Loan Details */}
      <div className="mb-4">
        <h3 className="mb-2 text-sm font-semibold uppercase text-gray-500">Loan Details</h3>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <span className="text-gray-500">Program:</span>
            <span className="ml-2 font-medium">{formatProgram(quote.program)}</span>
          </div>
          <div>
            <span className="text-gray-500">Term:</span>
            <span className="ml-2 font-medium">{quote.termYears} years</span>
          </div>
          <div>
            <span className="text-gray-500">Type:</span>
            <span className="ml-2 font-medium">{quote.fixed ? 'Fixed' : 'Adjustable'}</span>
          </div>
          <div>
            <span className="text-gray-500">Transaction:</span>
            <span className="ml-2 font-medium">{formatTransactionType(quote.transactionType)}</span>
          </div>
        </div>
      </div>

      {/* Transaction Details */}
      <div className="mb-4">
        <h3 className="mb-2 text-sm font-semibold uppercase text-gray-500">Transaction Details</h3>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {quote.salesPrice !== undefined && (
            <div>
              <span className="text-gray-500">Sales Price:</span>
              <span className="ml-2 font-medium">{formatCurrency(quote.salesPrice)}</span>
            </div>
          )}
          {quote.downPayment !== undefined && (
            <div>
              <span className="text-gray-500">Down Payment:</span>
              <span className="ml-2 font-medium">{formatCurrency(quote.downPayment)}</span>
            </div>
          )}
          <div>
            <span className="text-gray-500">Loan Amount:</span>
            <span className="ml-2 font-medium">{formatCurrency(quote.loanAmount)}</span>
          </div>
          {quote.debtPayoff !== undefined && quote.debtPayoff > 0 && (
            <div>
              <span className="text-gray-500">Debt Payoff:</span>
              <span className="ml-2 font-medium">{formatCurrency(quote.debtPayoff)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Additional Details */}
      <div className="mb-4">
        <h3 className="mb-2 text-sm font-semibold uppercase text-gray-500">Additional Details</h3>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <span className="text-gray-500">Points:</span>
            <span className="ml-2 font-medium">
              {quote.pointsPct !== undefined && quote.pointsPct > 0
                ? `${(quote.pointsPct * 100).toFixed(2)}% (${formatCurrency(pointsCost)})`
                : 'None'}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Buydown:</span>
            <span className="ml-2 font-medium">{formatBuydown(quote.buydown)}</span>
          </div>
          {quote.hoaMonthly !== undefined && quote.hoaMonthly > 0 && (
            <div>
              <span className="text-gray-500">Monthly HOA:</span>
              <span className="ml-2 font-medium">{formatCurrency(quote.hoaMonthly)}</span>
            </div>
          )}
          {quote.sellerConcessions && quote.sellerConcessions.requested > 0 && (
            <div>
              <span className="text-gray-500">Seller Concessions:</span>
              <span className="ml-2 font-medium">{formatCurrency(quote.sellerConcessions.requested)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Payment Summary */}
      <div className="mb-4 rounded bg-gray-100 p-3">
        <h3 className="mb-2 text-sm font-semibold uppercase text-gray-500">Monthly Payment</h3>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <span className="text-gray-500">P&I:</span>
            <span className="ml-2 font-bold">{formatCurrency(monthlyPI)}</span>
          </div>
          <div>
            <span className="text-gray-500">Est. PITI:</span>
            <span className="ml-2 font-bold">{formatCurrency(totalPiti)}</span>
          </div>
        </div>
      </div>

      {/* Buydown Schedule */}
      {buydownPhases && (
        <div className="mb-4">
          <h3 className="mb-2 text-sm font-semibold uppercase text-gray-500">Buydown Schedule</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-1 text-left font-medium">Period</th>
                <th className="py-1 text-right font-medium">Rate</th>
                <th className="py-1 text-right font-medium">Payment</th>
              </tr>
            </thead>
            <tbody>
              {buydownPhases.map((phase, index) => (
                <tr key={index} className="border-b border-gray-200">
                  <td className="py-1">{phase.years}</td>
                  <td className="py-1 text-right">{formatPercent(phase.rate)}</td>
                  <td className="py-1 text-right">{formatCurrency(phase.payment)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 text-sm text-gray-600">
            Buydown Subsidy: {formatCurrency(buydownSubsidy)}
          </div>
        </div>
      )}

      {/* Fee Breakdown */}
      {quote.fees.length > 0 && (
        <div className="mb-4">
          <h3 className="mb-2 text-sm font-semibold uppercase text-gray-500">Fee Breakdown</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-1 text-left font-medium">Description</th>
                <th className="py-1 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(feesByCategory).map(([category, fees]) => (
                <Fragment key={category}>
                  <tr className="bg-gray-50">
                    <td colSpan={2} className="py-1 font-medium capitalize">
                      {category.replace(/([A-Z])/g, ' $1').trim()}
                    </td>
                  </tr>
                  {fees.map((fee) => (
                    <tr key={fee.id} className="border-b border-gray-200">
                      <td className="py-1 pl-4">{fee.label}</td>
                      <td className="py-1 text-right">{formatCurrency(fee.amount)}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
              <tr className="border-t-2 border-gray-800 font-bold">
                <td className="py-1">Total Fees</td>
                <td className="py-1 text-right">{formatCurrency(totalFees)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PrintContent({ scenario, loProfile }: PrintContentProps) {
  // Perform comparison analysis
  const analysis = compareQuotes(scenario.quoteA, scenario.quoteB);

  // Determine badges
  const quoteABadges = {
    payment: analysis.betterPayment.winner === 'A',
    cashToClose: analysis.betterCashToClose.winner === 'A',
  };
  const quoteBBadges = {
    payment: analysis.betterPayment.winner === 'B',
    cashToClose: analysis.betterCashToClose.winner === 'B',
  };

  return (
    <div className="print-container min-h-screen bg-white p-8">
      {/* Header */}
      <div className="mb-6 border-b-2 border-gray-800 pb-4">
        <h1 className="text-2xl font-bold">
          {scenario.title || 'Loan Quote Comparison'}
        </h1>
        {scenario.customerEmail && (
          <p className="text-gray-600">Prepared for: {scenario.customerEmail}</p>
        )}
        <p className="text-sm text-gray-500">
          Generated: {new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      {/* LO Profile */}
      {loProfile && (
        <div className="mb-6 flex items-start gap-4 rounded border border-gray-300 p-4">
          {loProfile.photoUrl && (
            <img
              src={loProfile.photoUrl}
              alt={loProfile.name}
              className="h-16 w-16 rounded-full object-cover"
            />
          )}
          <div className="flex-1">
            <h2 className="font-bold">{loProfile.name}</h2>
            <p className="text-sm text-gray-600">NMLS# {loProfile.nmls}</p>
            <p className="text-sm text-gray-600">{formatPhone(loProfile.phone)}</p>
            {loProfile.website && (
              <p className="text-sm text-gray-600">{loProfile.website}</p>
            )}
            <p className="text-sm text-gray-600">{loProfile.officeAddress}</p>
          </div>
        </div>
      )}

      {/* Two-column Quote Comparison */}
      <div className="mb-6 grid grid-cols-2 gap-6">
        <PrintQuoteSection quote={scenario.quoteA} showBadges={quoteABadges} />
        <PrintQuoteSection quote={scenario.quoteB} showBadges={quoteBBadges} />
      </div>

      {/* Break-even Analysis */}
      <div className="mb-6 rounded border border-gray-300 p-4">
        <h2 className="mb-3 text-lg font-bold">Comparison Analysis</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="font-medium">Quote A</p>
            <p>Monthly PITI: {formatCurrency(analysis.pitiA.piti)}</p>
            <p>Est. Cash to Close: {formatCurrency(analysis.cashToCloseA)}</p>
          </div>
          <div>
            <p className="font-medium">Quote B</p>
            <p>Monthly PITI: {formatCurrency(analysis.pitiB.piti)}</p>
            <p>Est. Cash to Close: {formatCurrency(analysis.cashToCloseB)}</p>
          </div>
        </div>
        {analysis.breakEven.months !== null && (
          <div className="mt-3 border-t pt-3">
            <p className="font-medium">Break-even Analysis</p>
            <p className="text-sm text-gray-700">{analysis.explanation}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t pt-4 text-center text-xs text-gray-500">
        <p>This document is for informational purposes only and is not a commitment to lend.</p>
        <p>All rates and terms are subject to change without notice.</p>
      </div>
    </div>
  );
}
