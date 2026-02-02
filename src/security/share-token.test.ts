/**
 * @vitest-environment node
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  generateShareToken,
  verifyShareToken,
  hashToken,
  buildShareUrl,
  extractTokenFromPath,
} from './share-token';

// Set the secret before any tests run
const TEST_SECRET = 'test-secret-key-that-is-at-least-32-characters-long';

describe('share-token', () => {
  beforeAll(() => {
    process.env.SHARE_SECRET = TEST_SECRET;
  });

  afterAll(() => {
    delete process.env.SHARE_SECRET;
  });

  // ============================================================================
  // hashToken tests
  // ============================================================================

  describe('hashToken', () => {
    it('produces a SHA-256 hex hash', () => {
      const token = 'test-token';
      const hash = hashToken(token);
      // SHA-256 produces 64 hex characters
      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('produces consistent hashes for the same input', () => {
      const token = 'consistent-token';
      const hash1 = hashToken(token);
      const hash2 = hashToken(token);
      expect(hash1).toBe(hash2);
    });

    it('produces different hashes for different inputs', () => {
      const hash1 = hashToken('token-a');
      const hash2 = hashToken('token-b');
      expect(hash1).not.toBe(hash2);
    });

    it('handles empty string', () => {
      const hash = hashToken('');
      expect(hash).toHaveLength(64);
    });

    it('handles special characters', () => {
      const hash = hashToken('token-with-special-chars!@#$%^&*()');
      expect(hash).toHaveLength(64);
    });
  });

  // ============================================================================
  // generateShareToken tests
  // ============================================================================

  describe('generateShareToken', () => {
    it('generates a valid JWT token', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3); // JWT format: header.payload.signature
    });

    it('returns correct link data', async () => {
      const { linkData } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      expect(linkData.scenarioId).toBe('scenario-123');
      expect(linkData.recipientEmail).toBe('customer@example.com');
      expect(linkData.tokenHash).toHaveLength(64);
      expect(linkData.expiresAt).toBeInstanceOf(Date);
    });

    it('calculates expiration correctly', async () => {
      const now = Date.now();
      const { linkData } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      const expectedExpiry = now + 24 * 60 * 60 * 1000;
      const actualExpiry = linkData.expiresAt.getTime();

      // Allow 1 second tolerance for test execution time
      expect(Math.abs(actualExpiry - expectedExpiry)).toBeLessThan(1000);
    });

    it('uses default 168 hours (7 days) expiration', async () => {
      const now = Date.now();
      const { linkData } = await generateShareToken(
        'scenario-123',
        'customer@example.com'
      );

      const expectedExpiry = now + 168 * 60 * 60 * 1000;
      const actualExpiry = linkData.expiresAt.getTime();

      // Allow 1 second tolerance
      expect(Math.abs(actualExpiry - expectedExpiry)).toBeLessThan(1000);
    });

    it('generates unique tokens for same input', async () => {
      const { token: token1 } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );
      const { token: token2 } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      // Each token has unique jti
      expect(token1).not.toBe(token2);
    });

    it('throws when SHARE_SECRET is not set', async () => {
      const originalSecret = process.env.SHARE_SECRET;
      delete process.env.SHARE_SECRET;

      try {
        await expect(
          generateShareToken('scenario-123', 'customer@example.com')
        ).rejects.toThrow('SHARE_SECRET environment variable is not set or is too short');
      } finally {
        process.env.SHARE_SECRET = originalSecret;
      }
    });

    it('throws when SHARE_SECRET is too short', async () => {
      const originalSecret = process.env.SHARE_SECRET;
      process.env.SHARE_SECRET = 'short-secret';

      try {
        await expect(
          generateShareToken('scenario-123', 'customer@example.com')
        ).rejects.toThrow('SHARE_SECRET environment variable is not set or is too short');
      } finally {
        process.env.SHARE_SECRET = originalSecret;
      }
    });
  });

  // ============================================================================
  // verifyShareToken tests
  // ============================================================================

  describe('verifyShareToken', () => {
    it('verifies a valid token', async () => {
      const { token } = await generateShareToken(
        'scenario-456',
        'user@test.com',
        24
      );

      const result = await verifyShareToken(token);

      expect(result.valid).toBe(true);
      expect(result.payload?.sid).toBe('scenario-456');
      expect(result.payload?.rid).toBe('user@test.com');
      expect(result.payload?.jti).toBeDefined();
    });

    it('rejects an expired token', async () => {
      // Generate a token that expires very quickly
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        0.0001 // Very short expiration (0.36 seconds)
      );

      // Wait for expiration
      await new Promise((resolve) => setTimeout(resolve, 500));

      const result = await verifyShareToken(token);

      expect(result.valid).toBe(false);
      expect(result.error).toBe('Token has expired');
    });

    it('rejects a tampered token', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      // Tamper with the signature part
      const parts = token.split('.');
      parts[2] = 'tampered-signature';
      const tamperedToken = parts.join('.');

      const result = await verifyShareToken(tamperedToken);

      expect(result.valid).toBe(false);
      expect(result.error).toBe('Invalid token signature');
    });

    it('rejects a malformed token', async () => {
      const result = await verifyShareToken('not-a-jwt');

      expect(result.valid).toBe(false);
      expect(result.error).toBe('Malformed token');
    });

    it('rejects token signed with different secret', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      // Change the secret
      const originalSecret = process.env.SHARE_SECRET;
      process.env.SHARE_SECRET = 'different-secret-key-that-is-at-least-32-characters-long';

      try {
        const result = await verifyShareToken(token);
        expect(result.valid).toBe(false);
        expect(result.error).toBe('Invalid token signature');
      } finally {
        process.env.SHARE_SECRET = originalSecret;
      }
    });

    it('rejects empty token', async () => {
      const result = await verifyShareToken('');
      expect(result.valid).toBe(false);
    });
  });

  // ============================================================================
  // Token roundtrip tests
  // ============================================================================

  describe('token roundtrip', () => {
    it('generate -> verify roundtrip preserves data', async () => {
      const scenarioId = 'test-scenario-id';
      const email = 'test@example.com';

      const { token, linkData } = await generateShareToken(scenarioId, email, 24);
      const result = await verifyShareToken(token);

      expect(result.valid).toBe(true);
      expect(result.payload?.sid).toBe(scenarioId);
      expect(result.payload?.rid).toBe(email);
      expect(hashToken(token)).toBe(linkData.tokenHash);
    });

    it('generate -> hash -> lookup pattern works', async () => {
      const { token, linkData } = await generateShareToken(
        'scenario-789',
        'lookup@test.com',
        24
      );

      // Verify we can compute the same hash
      const computedHash = hashToken(token);
      expect(computedHash).toBe(linkData.tokenHash);

      // This hash could be used for DB lookup
      expect(computedHash).toHaveLength(64);
    });
  });

  // ============================================================================
  // buildShareUrl tests
  // ============================================================================

  describe('buildShareUrl', () => {
    it('builds relative URL without base', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      const url = buildShareUrl(token);

      expect(url).toMatch(/^\/view\//);
      expect(url).toContain(encodeURIComponent(token));
    });

    it('builds absolute URL with base', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      const url = buildShareUrl(token, 'https://example.com');

      expect(url).toMatch(/^https:\/\/example\.com\/view\//);
    });

    it('handles trailing slash in base URL', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      const url = buildShareUrl(token, 'https://example.com/');

      expect(url).toMatch(/^https:\/\/example\.com\/view\//);
      expect(url).not.toContain('//view');
    });

    it('encodes token for URL safety', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      const url = buildShareUrl(token);

      // JWT tokens contain characters that need encoding
      expect(url).toBe(`/view/${encodeURIComponent(token)}`);
    });
  });

  // ============================================================================
  // extractTokenFromPath tests
  // ============================================================================

  describe('extractTokenFromPath', () => {
    it('decodes URL-encoded token', () => {
      const original = 'eyJ.payload.signature';
      const encoded = encodeURIComponent(original);

      const result = extractTokenFromPath(encoded);

      expect(result).toBe(original);
    });

    it('handles already decoded token', () => {
      const token = 'simple-token';
      const result = extractTokenFromPath(token);
      expect(result).toBe(token);
    });

    it('roundtrips with buildShareUrl', async () => {
      const { token } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      const url = buildShareUrl(token);
      const pathToken = url.split('/view/')[1];
      const extracted = extractTokenFromPath(pathToken);

      expect(extracted).toBe(token);
    });
  });

  // ============================================================================
  // Security tests
  // ============================================================================

  describe('security properties', () => {
    it('token hash is not reversible to original token', async () => {
      const { token, linkData } = await generateShareToken(
        'scenario-123',
        'customer@example.com',
        24
      );

      // Hash should not contain any part of the token
      expect(linkData.tokenHash).not.toContain(token.substring(0, 10));
    });

    it('different scenarios produce different tokens', async () => {
      const { token: token1 } = await generateShareToken(
        'scenario-1',
        'customer@example.com',
        24
      );
      const { token: token2 } = await generateShareToken(
        'scenario-2',
        'customer@example.com',
        24
      );

      expect(token1).not.toBe(token2);
    });

    it('different recipients produce different tokens', async () => {
      const { token: token1 } = await generateShareToken(
        'scenario-123',
        'user1@example.com',
        24
      );
      const { token: token2 } = await generateShareToken(
        'scenario-123',
        'user2@example.com',
        24
      );

      expect(token1).not.toBe(token2);
    });
  });
});
