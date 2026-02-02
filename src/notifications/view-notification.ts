/**
 * Email notification service for alerting LOs when customers view shared quotes.
 *
 * Features:
 * - Throttling: max one notification per hour per scenario
 * - Uses Resend for email delivery
 * - Graceful degradation if email service unavailable
 */

import { Resend } from 'resend';
import { prisma } from '@/server/db';

// ============================================================================
// Configuration
// ============================================================================

const THROTTLE_HOURS = 1;
const THROTTLE_MS = THROTTLE_HOURS * 60 * 60 * 1000;

// Initialize Resend client (lazy initialization)
let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  if (resendClient) return resendClient;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return null;
  }

  resendClient = new Resend(apiKey);
  return resendClient;
}

// ============================================================================
// Types
// ============================================================================

export interface ViewNotificationInput {
  scenarioId: string;
  viewedAt: Date;
  userAgent?: string;
}

export interface NotificationResult {
  sent: boolean;
  throttled: boolean;
  error?: string;
}

interface ScenarioWithLO {
  id: string;
  title: string | null;
  customerEmail: string | null;
  lastNotifiedAt: Date | null;
  createdBy: {
    email: string;
    name: string;
  };
}

// ============================================================================
// Throttling
// ============================================================================

/**
 * Check if we should throttle notifications for this scenario.
 * Returns true if a notification was sent within the throttle period.
 *
 * @param lastNotifiedAt - The last notification timestamp
 * @param now - Current timestamp (injectable for testing)
 * @returns true if notification should be throttled
 */
export function shouldThrottle(lastNotifiedAt: Date | null, now: Date = new Date()): boolean {
  if (!lastNotifiedAt) {
    return false;
  }

  const timeSinceLastNotification = now.getTime() - lastNotifiedAt.getTime();
  return timeSinceLastNotification < THROTTLE_MS;
}

/**
 * Get remaining throttle time in minutes.
 *
 * @param lastNotifiedAt - The last notification timestamp
 * @param now - Current timestamp
 * @returns Minutes remaining, or 0 if not throttled
 */
export function getThrottleRemainingMinutes(
  lastNotifiedAt: Date | null,
  now: Date = new Date()
): number {
  if (!lastNotifiedAt) {
    return 0;
  }

  const timeSinceLastNotification = now.getTime() - lastNotifiedAt.getTime();
  const remainingMs = THROTTLE_MS - timeSinceLastNotification;

  if (remainingMs <= 0) {
    return 0;
  }

  return Math.ceil(remainingMs / (60 * 1000));
}

// ============================================================================
// Email Content
// ============================================================================

/**
 * Build the email subject line.
 */
export function buildEmailSubject(scenarioTitle: string | null): string {
  if (scenarioTitle) {
    return `Your customer viewed the quote: ${scenarioTitle}`;
  }
  return 'Your customer viewed the quote';
}

/**
 * Build the plain text email body.
 */
export function buildEmailBody(params: {
  loName: string;
  scenarioTitle: string | null;
  customerEmail: string | null;
  viewedAt: Date;
  scenarioUrl: string;
}): string {
  const { loName, scenarioTitle, customerEmail, viewedAt, scenarioUrl } = params;

  const formattedTime = viewedAt.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  const lines = [
    `Hi ${loName},`,
    '',
    'Great news! Your customer just viewed the loan quote comparison you shared.',
    '',
    '---',
    '',
  ];

  if (scenarioTitle) {
    lines.push(`Quote: ${scenarioTitle}`);
  }

  if (customerEmail) {
    lines.push(`Customer: ${customerEmail}`);
  }

  lines.push(
    `Viewed: ${formattedTime}`,
    '',
    '---',
    '',
    'View the scenario in your dashboard:',
    scenarioUrl,
    '',
    "This is a good time to follow up while the quote is fresh in your customer's mind!",
    '',
    'Best regards,',
    'Loan Worksheet App'
  );

  return lines.join('\n');
}

/**
 * Build the HTML email body.
 */
export function buildEmailHtml(params: {
  loName: string;
  scenarioTitle: string | null;
  customerEmail: string | null;
  viewedAt: Date;
  scenarioUrl: string;
}): string {
  const { loName, scenarioTitle, customerEmail, viewedAt, scenarioUrl } = params;

  const formattedTime = viewedAt.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.5; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #2563eb; margin-bottom: 20px;">Customer View Alert</h2>

  <p>Hi ${loName},</p>

  <p>Great news! Your customer just viewed the loan quote comparison you shared.</p>

  <div style="background-color: #f3f4f6; border-radius: 8px; padding: 16px; margin: 20px 0;">
    ${scenarioTitle ? `<p style="margin: 8px 0;"><strong>Quote:</strong> ${scenarioTitle}</p>` : ''}
    ${customerEmail ? `<p style="margin: 8px 0;"><strong>Customer:</strong> ${customerEmail}</p>` : ''}
    <p style="margin: 8px 0;"><strong>Viewed:</strong> ${formattedTime}</p>
  </div>

  <p>
    <a href="${scenarioUrl}" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500;">
      View Scenario
    </a>
  </p>

  <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
    This is a good time to follow up while the quote is fresh in your customer's mind!
  </p>

  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

  <p style="color: #9ca3af; font-size: 12px;">
    Loan Worksheet App
  </p>
</body>
</html>
`.trim();
}

// ============================================================================
// Core Notification Function
// ============================================================================

/**
 * Send a view notification email to the LO.
 * Handles throttling, email building, and database updates.
 *
 * @param input - The notification input data
 * @returns Notification result
 */
export async function sendViewNotification(
  input: ViewNotificationInput
): Promise<NotificationResult> {
  try {
    // Fetch scenario with LO info
    const scenario = await prisma.scenario.findUnique({
      where: { id: input.scenarioId },
      select: {
        id: true,
        title: true,
        customerEmail: true,
        lastNotifiedAt: true,
        createdBy: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    });

    if (!scenario) {
      return { sent: false, throttled: false, error: 'Scenario not found' };
    }

    // Check throttling
    if (shouldThrottle(scenario.lastNotifiedAt, input.viewedAt)) {
      return { sent: false, throttled: true };
    }

    // Get Resend client
    const resend = getResendClient();
    if (!resend) {
      // No API key configured - fail silently
      return { sent: false, throttled: false, error: 'Email service not configured' };
    }

    // Build email content
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3500';
    const scenarioUrl = `${baseUrl}/quotes/${scenario.id}`;

    const subject = buildEmailSubject(scenario.title);
    const text = buildEmailBody({
      loName: scenario.createdBy.name,
      scenarioTitle: scenario.title,
      customerEmail: scenario.customerEmail,
      viewedAt: input.viewedAt,
      scenarioUrl,
    });
    const html = buildEmailHtml({
      loName: scenario.createdBy.name,
      scenarioTitle: scenario.title,
      customerEmail: scenario.customerEmail,
      viewedAt: input.viewedAt,
      scenarioUrl,
    });

    // Send email
    const fromEmail = process.env.RESEND_FROM_EMAIL ?? 'noreply@loanworksheet.app';

    const { error } = await resend.emails.send({
      from: `Loan Worksheet <${fromEmail}>`,
      to: scenario.createdBy.email,
      subject,
      text,
      html,
    });

    if (error) {
      console.error('Failed to send view notification email:', error);
      return { sent: false, throttled: false, error: error.message };
    }

    // Update lastNotifiedAt
    await prisma.scenario.update({
      where: { id: input.scenarioId },
      data: { lastNotifiedAt: input.viewedAt },
    });

    return { sent: true, throttled: false };
  } catch (error) {
    console.error('Error in sendViewNotification:', error);
    return {
      sent: false,
      throttled: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Notify LO of a customer view.
 * This is the main entry point to be called from the view page.
 *
 * @param scenarioId - The scenario ID
 * @returns Notification result
 */
export async function notifyLOOfView(scenarioId: string): Promise<NotificationResult> {
  return sendViewNotification({
    scenarioId,
    viewedAt: new Date(),
  });
}
