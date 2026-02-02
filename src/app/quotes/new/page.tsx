'use client';

import { useState, useCallback } from 'react';
import { QuoteForm } from '@/components/quotes/quote-form';
import {
  getDefaultFormValues,
  type QuoteFormValues,
} from '@/components/quotes/quote-form-schema';

export default function NewQuotesPage() {
  const [quoteA, setQuoteA] = useState<QuoteFormValues>(() =>
    getDefaultFormValues('Quote A')
  );
  const [quoteB, setQuoteB] = useState<QuoteFormValues>(() =>
    getDefaultFormValues('Quote B')
  );

  // Placeholder for autosave - will be wired in Task 14
  const handleQuoteAChange = useCallback((values: QuoteFormValues) => {
    setQuoteA(values);
    // TODO: Autosave via server action (Task 14)
  }, []);

  const handleQuoteBChange = useCallback((values: QuoteFormValues) => {
    setQuoteB(values);
    // TODO: Autosave via server action (Task 14)
  }, []);

  // Determine badges based on comparison (placeholder logic)
  const quoteABadges = [];
  const quoteBBadges = [];

  // Compare rates - lower is better
  if (quoteA.rate < quoteB.rate) {
    quoteABadges.push({ label: 'Better Rate', variant: 'default' as const });
  } else if (quoteB.rate < quoteA.rate) {
    quoteBBadges.push({ label: 'Better Rate', variant: 'default' as const });
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold">Quote Comparison</h1>
          <p className="text-muted-foreground mt-2">
            Compare two mortgage quotes side by side
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <QuoteForm
            defaultValues={quoteA}
            onChange={handleQuoteAChange}
            badges={quoteABadges}
          />
          <QuoteForm
            defaultValues={quoteB}
            onChange={handleQuoteBChange}
            badges={quoteBBadges}
          />
        </div>

        {/* Placeholder for comparison analysis - Task 11 */}
        <div className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">Comparison Analysis</h2>
          <p className="text-muted-foreground mt-2">
            Break-even analysis and detailed comparison coming in Task 11.
          </p>
        </div>
      </div>
    </div>
  );
}
