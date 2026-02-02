/**
 * Customer view-only page for shared comparison scenarios.
 *
 * Features:
 * - Token-based access control (JWT verification)
 * - Read-only rendering of comparison
 * - LO profile display
 * - Analytics logging on view
 * - No-index meta tag for search engines
 */

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Shield } from 'lucide-react';
import { extractTokenFromPath, verifyShareTokenWithDb } from '@/security';
import { getScenario } from '@/app/quotes/actions';
import { getProfile } from '@/app/settings/actions';
import { notifyLOOfView } from '@/notifications';
import { logAnalyticsEvent } from './actions';
import { CustomerViewContent } from './customer-view-content';

export const metadata: Metadata = {
  title: 'Loan Quote Comparison | Secure Customer View',
  description: 'View your personalized loan quote comparison.',
  robots: {
    index: false,
    follow: false,
  },
};

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function CustomerViewPage({ params }: PageProps) {
  const resolvedParams = await params;
  const token = extractTokenFromPath(resolvedParams.token);

  // Verify the share token
  const verificationResult = await verifyShareTokenWithDb(token);

  if (!verificationResult.valid || !verificationResult.scenarioId) {
    return <AccessDeniedPage error={verificationResult.error ?? 'Invalid or expired link'} />;
  }

  // Fetch the scenario data
  const scenarioResult = await getScenario(verificationResult.scenarioId);

  if (!scenarioResult.success) {
    return <AccessDeniedPage error="Scenario not found" />;
  }

  const scenario = scenarioResult.data;

  // Fetch the LO profile
  const profileResult = await getProfile(scenario.createdByLOId);
  const loProfile = profileResult.success ? profileResult.data : null;

  // Log analytics event
  const headersList = await headers();
  const ip = headersList.get('x-forwarded-for')?.split(',')[0] ??
             headersList.get('x-real-ip') ??
             undefined;
  const userAgent = headersList.get('user-agent') ?? undefined;

  await logAnalyticsEvent({
    scenarioId: scenario.id,
    type: 'view',
    ip,
    userAgent,
  });

  // Notify LO of customer view (throttled to max once per hour)
  // This runs async without blocking the page render
  notifyLOOfView(scenario.id).catch((error) => {
    console.error('Failed to send view notification:', error);
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Secure View Banner */}
      <div className="bg-primary text-primary-foreground">
        <div className="container mx-auto flex items-center justify-center gap-2 py-2 text-sm">
          <Shield className="h-4 w-4" />
          <span>Secure Customer View</span>
        </div>
      </div>

      {/* Main Content */}
      <CustomerViewContent
        scenario={scenario}
        loProfile={loProfile}
        recipientEmail={verificationResult.recipientEmail}
        token={token}
      />
    </div>
  );
}

/**
 * Access denied page component for invalid or expired tokens.
 */
function AccessDeniedPage({ error }: { error: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="mx-auto max-w-md px-4 text-center">
        <div className="bg-destructive/10 text-destructive mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full">
          <Shield className="h-8 w-8" />
        </div>
        <h1 className="mb-2 text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground mb-4">{error}</p>
        <p className="text-muted-foreground text-sm">
          This link may have expired or been revoked. Please contact your loan officer for a new
          link.
        </p>
      </div>
    </div>
  );
}
