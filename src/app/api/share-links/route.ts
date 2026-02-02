/**
 * API route for creating share links.
 *
 * POST /api/share-links
 * Creates a secure, expiring share link for a scenario.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/server/db';
import { generateShareToken, buildShareUrl } from '@/security/share-token';

// Request body schema
const createShareLinkSchema = z.object({
  scenarioId: z.string().min(1, 'Scenario ID is required'),
  recipientEmail: z.string().email('Valid email is required'),
  expiresInHours: z.number().int().min(1).max(720).optional().default(168), // Default 7 days, max 30 days
});

export type CreateShareLinkRequest = z.infer<typeof createShareLinkSchema>;

export interface CreateShareLinkResponse {
  success: boolean;
  url?: string;
  expiresAt?: string;
  error?: string;
}

/**
 * Create a new share link for a scenario.
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<CreateShareLinkResponse>> {
  try {
    // Parse request body
    const body = await request.json();
    const validated = createShareLinkSchema.parse(body);

    // Verify scenario exists
    const scenario = await prisma.scenario.findUnique({
      where: { id: validated.scenarioId },
      select: { id: true },
    });

    if (!scenario) {
      return NextResponse.json(
        { success: false, error: 'Scenario not found' },
        { status: 404 }
      );
    }

    // Generate the token
    const { token, linkData } = await generateShareToken(
      validated.scenarioId,
      validated.recipientEmail,
      validated.expiresInHours
    );

    // Store the share link in the database
    await prisma.shareLink.create({
      data: {
        scenarioId: linkData.scenarioId,
        recipientEmail: linkData.recipientEmail,
        tokenHash: linkData.tokenHash,
        expiresAt: linkData.expiresAt,
      },
    });

    // Build the share URL
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
    const url = buildShareUrl(token, baseUrl);

    return NextResponse.json({
      success: true,
      url,
      expiresAt: linkData.expiresAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}`,
        },
        { status: 400 }
      );
    }

    // Don't expose internal errors
    console.error('Share link creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create share link' },
      { status: 500 }
    );
  }
}
