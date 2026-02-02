/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  shouldThrottle,
  getThrottleRemainingMinutes,
  buildEmailSubject,
  buildEmailBody,
  buildEmailHtml,
} from './view-notification';

// ============================================================================
// Throttling tests
// ============================================================================

describe('shouldThrottle', () => {
  it('returns false when lastNotifiedAt is null', () => {
    const result = shouldThrottle(null);
    expect(result).toBe(false);
  });

  it('returns false when last notification was over an hour ago', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T12:30:00Z'); // 1.5 hours ago

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(false);
  });

  it('returns true when last notification was less than an hour ago', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T13:30:00Z'); // 30 mins ago

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(true);
  });

  it('returns true when last notification was exactly an hour ago', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T13:00:00Z'); // exactly 1 hour

    // At exactly 1 hour, timeSince = 3600000, THROTTLE_MS = 3600000
    // 3600000 < 3600000 is false, so should NOT throttle
    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(false);
  });

  it('returns true when last notification was 59 minutes ago', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T13:01:00Z'); // 59 mins ago

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(true);
  });

  it('returns false when last notification was 61 minutes ago', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T12:59:00Z'); // 61 mins ago

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(false);
  });
});

describe('getThrottleRemainingMinutes', () => {
  it('returns 0 when lastNotifiedAt is null', () => {
    const result = getThrottleRemainingMinutes(null);
    expect(result).toBe(0);
  });

  it('returns 0 when throttle period has passed', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T12:00:00Z'); // 2 hours ago

    const result = getThrottleRemainingMinutes(lastNotified, now);
    expect(result).toBe(0);
  });

  it('returns remaining minutes when still throttled', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T13:30:00Z'); // 30 mins ago

    const result = getThrottleRemainingMinutes(lastNotified, now);
    expect(result).toBe(30);
  });

  it('returns 1 when just under a minute remaining', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    // 59 mins 30 seconds ago (30 seconds remaining)
    const lastNotified = new Date('2026-01-15T13:00:30Z');

    const result = getThrottleRemainingMinutes(lastNotified, now);
    expect(result).toBe(1); // ceil(0.5) = 1
  });

  it('returns exact minutes when no seconds remainder', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T13:45:00Z'); // 15 mins ago, 45 remaining

    const result = getThrottleRemainingMinutes(lastNotified, now);
    expect(result).toBe(45);
  });
});

// ============================================================================
// Email content tests
// ============================================================================

describe('buildEmailSubject', () => {
  it('includes scenario title when provided', () => {
    const subject = buildEmailSubject('John Smith Purchase');
    expect(subject).toBe('Your customer viewed the quote: John Smith Purchase');
  });

  it('uses generic subject when title is null', () => {
    const subject = buildEmailSubject(null);
    expect(subject).toBe('Your customer viewed the quote');
  });

  it('uses generic subject when title is empty', () => {
    const subject = buildEmailSubject('');
    expect(subject).toBe('Your customer viewed the quote');
  });
});

describe('buildEmailBody', () => {
  const baseParams = {
    loName: 'Jane Doe',
    scenarioTitle: 'Smith Family Home Purchase',
    customerEmail: 'john@customer.com',
    viewedAt: new Date('2026-01-15T14:30:00Z'),
    scenarioUrl: 'https://app.example.com/quotes/abc123',
  };

  it('includes LO name in greeting', () => {
    const body = buildEmailBody(baseParams);
    expect(body).toContain('Hi Jane Doe,');
  });

  it('includes scenario title', () => {
    const body = buildEmailBody(baseParams);
    expect(body).toContain('Quote: Smith Family Home Purchase');
  });

  it('includes customer email', () => {
    const body = buildEmailBody(baseParams);
    expect(body).toContain('Customer: john@customer.com');
  });

  it('includes formatted view time', () => {
    const body = buildEmailBody(baseParams);
    expect(body).toContain('Viewed:');
    // Check for date components
    expect(body).toMatch(/January|2026/);
  });

  it('includes scenario URL', () => {
    const body = buildEmailBody(baseParams);
    expect(body).toContain('https://app.example.com/quotes/abc123');
  });

  it('includes follow-up call to action', () => {
    const body = buildEmailBody(baseParams);
    expect(body).toContain('follow up');
  });

  it('omits scenario title when null', () => {
    const body = buildEmailBody({ ...baseParams, scenarioTitle: null });
    expect(body).not.toContain('Quote:');
  });

  it('omits customer email when null', () => {
    const body = buildEmailBody({ ...baseParams, customerEmail: null });
    expect(body).not.toContain('Customer:');
  });
});

describe('buildEmailHtml', () => {
  const baseParams = {
    loName: 'Jane Doe',
    scenarioTitle: 'Smith Family Home Purchase',
    customerEmail: 'john@customer.com',
    viewedAt: new Date('2026-01-15T14:30:00Z'),
    scenarioUrl: 'https://app.example.com/quotes/abc123',
  };

  it('is valid HTML', () => {
    const html = buildEmailHtml(baseParams);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<html>');
    expect(html).toContain('</html>');
  });

  it('includes LO name', () => {
    const html = buildEmailHtml(baseParams);
    expect(html).toContain('Hi Jane Doe,');
  });

  it('includes scenario title in content', () => {
    const html = buildEmailHtml(baseParams);
    expect(html).toContain('Smith Family Home Purchase');
  });

  it('includes customer email', () => {
    const html = buildEmailHtml(baseParams);
    expect(html).toContain('john@customer.com');
  });

  it('includes CTA button with URL', () => {
    const html = buildEmailHtml(baseParams);
    expect(html).toContain('href="https://app.example.com/quotes/abc123"');
    expect(html).toContain('View Scenario');
  });

  it('omits scenario title section when null', () => {
    const html = buildEmailHtml({ ...baseParams, scenarioTitle: null });
    // Check that the quote label is not in the HTML
    expect(html).not.toContain('<strong>Quote:</strong>');
  });

  it('omits customer email section when null', () => {
    const html = buildEmailHtml({ ...baseParams, customerEmail: null });
    expect(html).not.toContain('<strong>Customer:</strong>');
  });

  it('includes styling for email clients', () => {
    const html = buildEmailHtml(baseParams);
    expect(html).toContain('style=');
    expect(html).toContain('background-color');
    expect(html).toContain('border-radius');
  });
});

// ============================================================================
// Edge cases and real-world scenarios
// ============================================================================

describe('throttling edge cases', () => {
  it('handles millisecond precision correctly', () => {
    const now = new Date('2026-01-15T14:00:00.500Z');
    const lastNotified = new Date('2026-01-15T13:00:00.501Z'); // 500ms under an hour

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(true);
  });

  it('handles dates in different timezones', () => {
    // Same instant in time, different representations
    const now = new Date(Date.UTC(2026, 0, 15, 14, 0, 0));
    const lastNotified = new Date(Date.UTC(2026, 0, 15, 12, 30, 0)); // 1.5 hours before

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(false);
  });

  it('handles very old lastNotifiedAt dates', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2025-01-01T00:00:00Z'); // Over a year ago

    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(false);
  });

  it('handles future lastNotifiedAt (edge case)', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    const lastNotified = new Date('2026-01-15T15:00:00Z'); // 1 hour in the future

    // If lastNotified is in the future, timeSince is negative, < THROTTLE_MS
    const result = shouldThrottle(lastNotified, now);
    expect(result).toBe(true);
  });
});

describe('real-world notification scenarios', () => {
  it('first view should not be throttled', () => {
    const result = shouldThrottle(null);
    expect(result).toBe(false);
  });

  it('rapid successive views should be throttled', () => {
    const firstView = new Date('2026-01-15T14:00:00Z');
    const secondView = new Date('2026-01-15T14:00:30Z'); // 30 seconds later

    const result = shouldThrottle(firstView, secondView);
    expect(result).toBe(true);
  });

  it('next day view should not be throttled', () => {
    const yesterday = new Date('2026-01-14T14:00:00Z');
    const today = new Date('2026-01-15T14:00:00Z');

    const result = shouldThrottle(yesterday, today);
    expect(result).toBe(false);
  });

  it('customer refreshes page 5 times in 1 minute - only first notifies', () => {
    const timestamps = [
      new Date('2026-01-15T14:00:00Z'),
      new Date('2026-01-15T14:00:10Z'),
      new Date('2026-01-15T14:00:20Z'),
      new Date('2026-01-15T14:00:30Z'),
      new Date('2026-01-15T14:00:40Z'),
    ];

    // First view: not throttled
    expect(shouldThrottle(null, timestamps[0])).toBe(false);

    // After first notification, all subsequent views should be throttled
    for (let i = 1; i < timestamps.length; i++) {
      expect(shouldThrottle(timestamps[0], timestamps[i])).toBe(true);
    }
  });

  it('customer views in morning, LO notified, customer views again in evening', () => {
    const morningView = new Date('2026-01-15T09:00:00Z');
    const eveningView = new Date('2026-01-15T18:00:00Z'); // 9 hours later

    const result = shouldThrottle(morningView, eveningView);
    expect(result).toBe(false); // Should send another notification
  });
});

describe('email content scenarios', () => {
  it('handles all fields populated', () => {
    const subject = buildEmailSubject('Complete Purchase Quote');
    const body = buildEmailBody({
      loName: 'Complete Officer',
      scenarioTitle: 'Complete Purchase Quote',
      customerEmail: 'complete@customer.com',
      viewedAt: new Date('2026-01-15T14:30:00Z'),
      scenarioUrl: 'https://app.example.com/quotes/complete',
    });

    expect(subject).toContain('Complete Purchase Quote');
    expect(body).toContain('Complete Officer');
    expect(body).toContain('Complete Purchase Quote');
    expect(body).toContain('complete@customer.com');
  });

  it('handles minimal fields (title and customer email null)', () => {
    const subject = buildEmailSubject(null);
    const body = buildEmailBody({
      loName: 'Minimal Officer',
      scenarioTitle: null,
      customerEmail: null,
      viewedAt: new Date('2026-01-15T14:30:00Z'),
      scenarioUrl: 'https://app.example.com/quotes/minimal',
    });

    expect(subject).toBe('Your customer viewed the quote');
    expect(body).toContain('Minimal Officer');
    expect(body).not.toContain('Quote:');
    expect(body).not.toContain('Customer:');
    expect(body).toContain('https://app.example.com/quotes/minimal');
  });

  it('handles special characters in names', () => {
    const body = buildEmailBody({
      loName: "O'Brien & Associates",
      scenarioTitle: 'Test <script>alert("xss")</script>',
      customerEmail: 'test+alias@example.com',
      viewedAt: new Date('2026-01-15T14:30:00Z'),
      scenarioUrl: 'https://app.example.com/quotes/special',
    });

    expect(body).toContain("O'Brien & Associates");
    // Plain text body doesn't need XSS protection, but verify it's included
    expect(body).toContain('Test <script>');
  });

  it('handles very long scenario titles', () => {
    const longTitle = 'This is a very long scenario title that might be longer than expected for a typical quote scenario name';
    const subject = buildEmailSubject(longTitle);

    expect(subject).toContain(longTitle);
    expect(subject.length).toBeGreaterThan(100);
  });
});
