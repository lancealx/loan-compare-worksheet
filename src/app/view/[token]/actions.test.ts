/**
 * Tests for view analytics actions.
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { prisma } from '@/server/db';
import { logAnalyticsEvent, getViewCount, getAnalyticsEvents } from './actions';

describe('View Analytics Actions', () => {
  // Test data
  let testScenarioId: string;
  let testQuoteAId: string;
  let testQuoteBId: string;
  let testLoId: string;

  beforeEach(async () => {
    // Create test LO profile
    const lo = await prisma.lOProfile.create({
      data: {
        email: `test-${Date.now()}@analytics-test.com`,
        name: 'Test LO',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: '123 Test St',
      },
    });
    testLoId = lo.id;

    // Create test quotes
    const quoteA = await prisma.quote.create({
      data: {
        name: 'Quote A',
        transactionType: 'purchase',
        program: 'conventional',
        termYears: 30,
        fixed: true,
        rate: 0.065,
        apr: 0.067,
        loanAmount: 400000,
        buydown: 'none',
      },
    });
    testQuoteAId = quoteA.id;

    const quoteB = await prisma.quote.create({
      data: {
        name: 'Quote B',
        transactionType: 'purchase',
        program: 'conventional',
        termYears: 30,
        fixed: true,
        rate: 0.06,
        apr: 0.062,
        loanAmount: 400000,
        buydown: 'none',
      },
    });
    testQuoteBId = quoteB.id;

    // Create test scenario
    const scenario = await prisma.scenario.create({
      data: {
        createdById: testLoId,
        quoteAId: testQuoteAId,
        quoteBId: testQuoteBId,
      },
    });
    testScenarioId = scenario.id;
  });

  afterEach(async () => {
    // Clean up in correct order (analytics first due to FK constraints)
    await prisma.analyticsEvent.deleteMany({
      where: { scenarioId: testScenarioId },
    });
    await prisma.scenario.deleteMany({
      where: { id: testScenarioId },
    });
    await prisma.quote.deleteMany({
      where: { id: { in: [testQuoteAId, testQuoteBId] } },
    });
    await prisma.lOProfile.deleteMany({
      where: { id: testLoId },
    });
  });

  describe('logAnalyticsEvent', () => {
    it('logs a view event successfully', async () => {
      const result = await logAnalyticsEvent({
        scenarioId: testScenarioId,
        type: 'view',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBeDefined();
      }
    });

    it('logs event with IP and user agent', async () => {
      const result = await logAnalyticsEvent({
        scenarioId: testScenarioId,
        type: 'view',
        ip: '192.168.1.1',
        userAgent: 'Mozilla/5.0 Test Browser',
      });

      expect(result.success).toBe(true);

      // Verify the event was stored correctly
      const event = await prisma.analyticsEvent.findFirst({
        where: { scenarioId: testScenarioId },
        orderBy: { createdAt: 'desc' },
      });

      expect(event?.ip).toBe('192.168.1.1');
      expect(event?.userAgent).toBe('Mozilla/5.0 Test Browser');
    });

    it('logs event with metadata', async () => {
      const result = await logAnalyticsEvent({
        scenarioId: testScenarioId,
        type: 'view',
        metadata: { source: 'email', campaignId: 'summer-2024' },
      });

      expect(result.success).toBe(true);

      // Verify metadata was stored
      const event = await prisma.analyticsEvent.findFirst({
        where: { scenarioId: testScenarioId },
        orderBy: { createdAt: 'desc' },
      });

      expect(event?.metadata).toBeDefined();
      const metadata = JSON.parse(event!.metadata!);
      expect(metadata.source).toBe('email');
      expect(metadata.campaignId).toBe('summer-2024');
    });

    it('logs pdf_download event type', async () => {
      const result = await logAnalyticsEvent({
        scenarioId: testScenarioId,
        type: 'pdf_download',
      });

      expect(result.success).toBe(true);

      const event = await prisma.analyticsEvent.findFirst({
        where: { scenarioId: testScenarioId },
        orderBy: { createdAt: 'desc' },
      });

      expect(event?.type).toBe('pdf_download');
    });

    it('handles null IP gracefully', async () => {
      const result = await logAnalyticsEvent({
        scenarioId: testScenarioId,
        type: 'view',
        ip: undefined,
      });

      expect(result.success).toBe(true);

      const event = await prisma.analyticsEvent.findFirst({
        where: { scenarioId: testScenarioId },
        orderBy: { createdAt: 'desc' },
      });

      expect(event?.ip).toBeNull();
    });
  });

  describe('getViewCount', () => {
    it('returns 0 for scenario with no views', async () => {
      const result = await getViewCount(testScenarioId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(0);
      }
    });

    it('returns correct count after multiple views', async () => {
      // Log 3 view events
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });

      const result = await getViewCount(testScenarioId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(3);
      }
    });

    it('only counts view events, not pdf_download', async () => {
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'pdf_download' });
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });

      const result = await getViewCount(testScenarioId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(2);
      }
    });
  });

  describe('getAnalyticsEvents', () => {
    it('returns empty array for scenario with no events', async () => {
      const result = await getAnalyticsEvents(testScenarioId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it('returns events in descending order by createdAt', async () => {
      // Log events with slight delay to ensure different timestamps
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });
      await new Promise((resolve) => setTimeout(resolve, 10));
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'pdf_download' });

      const result = await getAnalyticsEvents(testScenarioId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        // Most recent first
        expect(result.data[0].type).toBe('pdf_download');
        expect(result.data[1].type).toBe('view');
      }
    });

    it('includes id, type, and createdAt fields', async () => {
      await logAnalyticsEvent({ scenarioId: testScenarioId, type: 'view' });

      const result = await getAnalyticsEvents(testScenarioId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data[0]).toHaveProperty('id');
        expect(result.data[0]).toHaveProperty('type');
        expect(result.data[0]).toHaveProperty('createdAt');
      }
    });
  });
});
