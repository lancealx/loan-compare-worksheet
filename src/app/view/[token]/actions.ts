'use server';

/**
 * Server actions for customer view analytics.
 * Handles logging view events to the database.
 */

import { prisma } from '@/server/db';

// ============================================================================
// Types
// ============================================================================

export interface AnalyticsEventInput {
  scenarioId: string;
  type: 'view' | 'pdf_download';
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

// ============================================================================
// Server Actions
// ============================================================================

/**
 * Log an analytics event for a scenario.
 * Used to track customer views and interactions.
 *
 * @param input - The analytics event data
 * @returns Success result with event ID
 */
export async function logAnalyticsEvent(
  input: AnalyticsEventInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const event = await prisma.analyticsEvent.create({
      data: {
        scenarioId: input.scenarioId,
        type: input.type,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
        metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      },
    });

    return { success: true, data: { id: event.id } };
  } catch (error) {
    // Log error but don't fail the page load - analytics is non-critical
    console.error('Failed to log analytics event:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get view count for a scenario.
 *
 * @param scenarioId - The scenario ID
 * @returns View count
 */
export async function getViewCount(
  scenarioId: string
): Promise<ActionResult<number>> {
  try {
    const count = await prisma.analyticsEvent.count({
      where: {
        scenarioId,
        type: 'view',
      },
    });

    return { success: true, data: count };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get all analytics events for a scenario.
 *
 * @param scenarioId - The scenario ID
 * @returns List of analytics events
 */
export async function getAnalyticsEvents(
  scenarioId: string
): Promise<ActionResult<Array<{ id: string; type: string; createdAt: Date }>>> {
  try {
    const events = await prisma.analyticsEvent.findMany({
      where: { scenarioId },
      select: {
        id: true,
        type: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return { success: true, data: events };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
