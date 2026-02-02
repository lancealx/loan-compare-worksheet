'use client';

/**
 * Customer view content component.
 * Renders the comparison scenario in read-only mode.
 */

import { TooltipProvider } from '@radix-ui/react-tooltip';
import type { ComparisonScenario, LOProfile } from '@/domain/types';
import { compareQuotes } from '@/analysis';
import { LOProfileCard } from '@/components/profile/lo-profile-card';
import { PaymentCard } from '@/components/payments/payment-card';
import { BreakEvenAnalysis } from '@/components/comparison/break-even-analysis';
import { ComparisonBadges } from '@/components/comparison/comparison-badge';
import { DownloadPDFButton } from '@/components/pdf';
import { QuoteDisplayCard } from './quote-display-card';

interface CustomerViewContentProps {
  /** The comparison scenario to display */
  scenario: ComparisonScenario;
  /** The loan officer profile (optional) */
  loProfile: LOProfile | null;
  /** The recipient email from the share link */
  recipientEmail?: string;
  /** The share token for PDF download */
  token?: string;
}

/**
 * CustomerViewContent displays the full comparison in read-only mode.
 *
 * Features:
 * - Two-column quote comparison layout
 * - LO profile card
 * - Payment and buydown schedules
 * - Break-even analysis
 * - Comparison badges
 */
export function CustomerViewContent({
  scenario,
  loProfile,
  recipientEmail,
  token,
}: CustomerViewContentProps) {
  // Perform comparison analysis
  const analysis = compareQuotes(scenario.quoteA, scenario.quoteB);

  return (
    <TooltipProvider>
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="mb-2 text-3xl font-bold">
                {scenario.title || 'Loan Quote Comparison'}
              </h1>
              {recipientEmail && (
                <p className="text-muted-foreground">
                  Prepared for: {recipientEmail}
                </p>
              )}
            </div>
            {token && (
              <DownloadPDFButton token={token} variant="outline" />
            )}
          </div>
        </div>

        {/* LO Profile */}
        {loProfile && (
          <div className="mb-8">
            <LOProfileCard profile={loProfile} compact />
          </div>
        )}

        {/* Quote Comparison Grid */}
        <div className="mb-8 grid gap-6 lg:grid-cols-2">
          {/* Quote A */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">{scenario.quoteA.name}</h2>
              <ComparisonBadges
                quote="A"
                paymentWinner={analysis.betterPayment.winner}
                paymentDifference={analysis.betterPayment.difference}
                paymentValue={analysis.pitiA.piti}
                cashToCloseWinner={analysis.betterCashToClose.winner}
                cashToCloseDifference={analysis.betterCashToClose.difference}
                cashToCloseValue={analysis.cashToCloseA}
              />
            </div>
            <QuoteDisplayCard quote={scenario.quoteA} />
            <PaymentCard quote={scenario.quoteA} readOnly />
          </div>

          {/* Quote B */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">{scenario.quoteB.name}</h2>
              <ComparisonBadges
                quote="B"
                paymentWinner={analysis.betterPayment.winner}
                paymentDifference={analysis.betterPayment.difference}
                paymentValue={analysis.pitiB.piti}
                cashToCloseWinner={analysis.betterCashToClose.winner}
                cashToCloseDifference={analysis.betterCashToClose.difference}
                cashToCloseValue={analysis.cashToCloseB}
              />
            </div>
            <QuoteDisplayCard quote={scenario.quoteB} />
            <PaymentCard quote={scenario.quoteB} readOnly />
          </div>
        </div>

        {/* Break-even Analysis */}
        <div className="mb-8">
          <BreakEvenAnalysis analysis={analysis} />
        </div>

        {/* Footer */}
        <div className="text-muted-foreground border-t pt-6 text-center text-sm">
          <p>
            This is a secure, read-only view of your loan quote comparison.
          </p>
          <p>
            For questions or to make changes, please contact your loan officer.
          </p>
        </div>
      </div>
    </TooltipProvider>
  );
}
