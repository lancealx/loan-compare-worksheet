/**
 * Share token verification with database validation.
 * Combines JWT verification with database state checks.
 */

import { prisma } from '@/server/db';
import {
  verifyShareToken,
  hashToken,
  type ShareTokenPayload,
} from './share-token';

export interface DbVerificationResult {
  valid: boolean;
  payload?: ShareTokenPayload;
  scenarioId?: string;
  recipientEmail?: string;
  error?: string;
}

/**
 * Verify a share token and validate against database.
 *
 * Checks:
 * 1. JWT signature and expiration (from jose)
 * 2. Token hash exists in database
 * 3. Token is not disabled
 * 4. Token has not expired (DB timestamp check)
 *
 * Note: For MVP, tokens allow multi-use until expiry.
 * Future: add one-time use option if usedAt is set.
 *
 * @param token - The JWT token to verify
 * @returns Verification result with scenario and recipient info
 */
export async function verifyShareTokenWithDb(
  token: string
): Promise<DbVerificationResult> {
  // First verify JWT signature and expiration
  const jwtResult = await verifyShareToken(token);

  if (!jwtResult.valid) {
    return { valid: false, error: jwtResult.error };
  }

  const payload = jwtResult.payload!;
  const tokenHash = hashToken(token);

  // Look up the token in the database
  const shareLink = await prisma.shareLink.findUnique({
    where: { tokenHash },
    select: {
      scenarioId: true,
      recipientEmail: true,
      expiresAt: true,
      disabled: true,
      usedAt: true,
    },
  });

  if (!shareLink) {
    return { valid: false, error: 'Share link not found' };
  }

  // Check if disabled
  if (shareLink.disabled) {
    return { valid: false, error: 'Share link has been revoked' };
  }

  // Check expiration (redundant with JWT but provides additional DB-level control)
  if (new Date() > shareLink.expiresAt) {
    return { valid: false, error: 'Share link has expired' };
  }

  // Verify scenario ID matches
  if (shareLink.scenarioId !== payload.sid) {
    return { valid: false, error: 'Token scenario mismatch' };
  }

  return {
    valid: true,
    payload,
    scenarioId: shareLink.scenarioId,
    recipientEmail: shareLink.recipientEmail,
  };
}

/**
 * Mark a share link as used (records first access time).
 * Does not prevent future use for MVP - just records the timestamp.
 *
 * @param token - The JWT token
 */
export async function markShareLinkUsed(token: string): Promise<void> {
  const tokenHash = hashToken(token);

  await prisma.shareLink.updateMany({
    where: {
      tokenHash,
      usedAt: null, // Only update if not previously marked
    },
    data: {
      usedAt: new Date(),
    },
  });
}

/**
 * Disable a share link (revoke access).
 *
 * @param tokenHash - The hash of the token to disable
 */
export async function disableShareLink(tokenHash: string): Promise<void> {
  await prisma.shareLink.update({
    where: { tokenHash },
    data: { disabled: true },
  });
}

/**
 * Disable all share links for a scenario.
 *
 * @param scenarioId - The scenario ID
 */
export async function disableAllShareLinksForScenario(
  scenarioId: string
): Promise<void> {
  await prisma.shareLink.updateMany({
    where: { scenarioId },
    data: { disabled: true },
  });
}
