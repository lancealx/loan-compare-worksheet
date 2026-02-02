/**
 * Print-optimized page for PDF generation.
 *
 * This route renders the comparison scenario in a print-friendly layout
 * without interactive elements. It is designed to be rendered by Playwright
 * for server-side PDF generation.
 *
 * Features:
 * - Read-only rendering of comparison
 * - Print-optimized CSS (no shadows, backgrounds, etc.)
 * - LO profile display
 * - No interactive tooltips or buttons
 */

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getScenario } from '@/app/quotes/actions';
import { getProfile } from '@/app/settings/actions';
import { PrintContent } from './print-content';

export const metadata: Metadata = {
  title: 'Loan Quote Comparison | Print',
  robots: {
    index: false,
    follow: false,
  },
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PrintPage({ params }: PageProps) {
  const resolvedParams = await params;
  const scenarioId = resolvedParams.id;

  // Fetch the scenario data
  const scenarioResult = await getScenario(scenarioId);

  if (!scenarioResult.success) {
    notFound();
  }

  const scenario = scenarioResult.data;

  // Fetch the LO profile
  const profileResult = await getProfile(scenario.createdByLOId);
  const loProfile = profileResult.success ? profileResult.data : null;

  return <PrintContent scenario={scenario} loProfile={loProfile} />;
}
