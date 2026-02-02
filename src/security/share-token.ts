/**
 * Secure share link token utilities.
 * Generates and verifies signed JWT tokens for customer share links.
 *
 * Tokens contain:
 * - sid: scenario ID
 * - rid: recipient email
 * - jti: unique token ID
 * - exp: expiration timestamp
 *
 * Security: Only the hash of the token is stored in DB, never the full token.
 */

import * as jose from 'jose';
import { createHash, randomUUID } from 'crypto';

// Token payload interface
export interface ShareTokenPayload {
  sid: string; // Scenario ID
  rid: string; // Recipient email
  jti: string; // Unique token ID
}

// Verification result
export interface ShareTokenVerificationResult {
  valid: boolean;
  payload?: ShareTokenPayload;
  error?: string;
}

// Share link data for database storage
export interface ShareLinkData {
  scenarioId: string;
  recipientEmail: string;
  tokenHash: string;
  expiresAt: Date;
}

/**
 * Get the SHARE_SECRET as a Uint8Array for jose.
 * Throws if SHARE_SECRET is not configured or too short.
 */
function getSecretKey(): Uint8Array {
  const secret = process.env.SHARE_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SHARE_SECRET environment variable is not set or is too short (minimum 32 characters)');
  }
  // Use UTF-8 encoding for the secret
  return new TextEncoder().encode(secret);
}

/**
 * Compute SHA-256 hash of a token for storage.
 * Never store the raw token - only the hash.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Generate a secure share token and its hash.
 *
 * @param scenarioId - The scenario ID to share
 * @param recipientEmail - The intended recipient's email
 * @param expiresInHours - Hours until token expires (default 168 = 7 days)
 * @returns The signed JWT token and data for DB storage
 */
export async function generateShareToken(
  scenarioId: string,
  recipientEmail: string,
  expiresInHours: number = 168
): Promise<{ token: string; linkData: ShareLinkData }> {
  const secret = getSecretKey();
  const tokenId = randomUUID();
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

  const payload: ShareTokenPayload = {
    sid: scenarioId,
    rid: recipientEmail,
    jti: tokenId,
  };

  const token = await new jose.SignJWT(payload as unknown as jose.JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(expiresAt)
    .setIssuedAt()
    .sign(secret);

  return {
    token,
    linkData: {
      scenarioId,
      recipientEmail,
      tokenHash: hashToken(token),
      expiresAt,
    },
  };
}

/**
 * Verify a share token signature and expiration.
 * Does NOT check database state - use verifyShareTokenWithDb for full verification.
 *
 * @param token - The JWT token to verify
 * @returns Verification result with payload if valid
 */
export async function verifyShareToken(
  token: string
): Promise<ShareTokenVerificationResult> {
  try {
    const secret = getSecretKey();
    const { payload } = await jose.jwtVerify(token, secret);

    // Extract and validate required fields
    const sid = payload.sid as string | undefined;
    const rid = payload.rid as string | undefined;
    const jti = payload.jti as string | undefined;

    if (!sid || !rid || !jti) {
      return { valid: false, error: 'Invalid token payload' };
    }

    return {
      valid: true,
      payload: { sid, rid, jti },
    };
  } catch (error) {
    if (error instanceof jose.errors.JWTExpired) {
      return { valid: false, error: 'Token has expired' };
    }
    if (error instanceof jose.errors.JWSSignatureVerificationFailed) {
      return { valid: false, error: 'Invalid token signature' };
    }
    if (error instanceof jose.errors.JWSInvalid) {
      return { valid: false, error: 'Malformed token' };
    }
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Token verification failed',
    };
  }
}

/**
 * Build the public share URL from a token.
 *
 * @param token - The JWT token
 * @param baseUrl - The base URL of the application (optional, defaults to relative path)
 * @returns The full share URL
 */
export function buildShareUrl(token: string, baseUrl?: string): string {
  const encodedToken = encodeURIComponent(token);
  if (baseUrl) {
    return `${baseUrl.replace(/\/$/, '')}/view/${encodedToken}`;
  }
  return `/view/${encodedToken}`;
}

/**
 * Extract token from a share URL path.
 *
 * @param tokenParam - The token parameter from the URL (may be encoded)
 * @returns The decoded token
 */
export function extractTokenFromPath(tokenParam: string): string {
  return decodeURIComponent(tokenParam);
}
