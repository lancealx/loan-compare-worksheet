/**
 * API route for PDF generation.
 *
 * GET /api/pdf?scenarioId=xxx - Generate PDF for a scenario (LO access)
 * GET /api/pdf?token=xxx - Generate PDF for customer via share token
 *
 * Uses Playwright to render the print page and generate a PDF.
 */

import { NextRequest, NextResponse } from 'next/server';
import { chromium } from 'playwright';
import { z } from 'zod';
import { prisma } from '@/server/db';
import { verifyShareToken } from '@/security/share-token';

// Query parameter schema
const querySchema = z.object({
  scenarioId: z.string().optional(),
  token: z.string().optional(),
}).refine(
  (data) => data.scenarioId || data.token,
  { message: 'Either scenarioId or token is required' }
);

/**
 * Generate PDF from a scenario.
 */
export async function GET(request: NextRequest): Promise<Response> {
  let browser;

  try {
    const searchParams = request.nextUrl.searchParams;

    // Parse and validate query parameters
    const params = querySchema.parse({
      scenarioId: searchParams.get('scenarioId') ?? undefined,
      token: searchParams.get('token') ?? undefined,
    });

    let scenarioId: string;

    // Determine scenario ID based on access method
    if (params.token) {
      // Customer access via share token
      const verification = await verifyShareToken(params.token);
      if (!verification.valid || !verification.payload?.sid) {
        return NextResponse.json(
          { error: 'Invalid or expired token' },
          { status: 403 }
        );
      }
      scenarioId = verification.payload.sid;
    } else if (params.scenarioId) {
      // Direct access (LO access) - verify scenario exists
      const scenario = await prisma.scenario.findUnique({
        where: { id: params.scenarioId },
        select: { id: true },
      });

      if (!scenario) {
        return NextResponse.json(
          { error: 'Scenario not found' },
          { status: 404 }
        );
      }
      scenarioId = scenario.id;
    } else {
      return NextResponse.json(
        { error: 'Either scenarioId or token is required' },
        { status: 400 }
      );
    }

    // Build the print page URL
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3500';
    const printUrl = `${baseUrl}/print/${scenarioId}`;

    // Launch browser and generate PDF
    browser = await chromium.launch({
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const context = await browser.newContext();
    const page = await context.newPage();

    // Navigate to the print page
    await page.goto(printUrl, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });

    // Set print media for proper styling
    await page.emulateMedia({ media: 'print' });

    // Generate PDF
    const pdfBuffer = await page.pdf({
      format: 'Letter',
      printBackground: true,
      margin: {
        top: '0.5in',
        right: '0.5in',
        bottom: '0.5in',
        left: '0.5in',
      },
    });

    // Close browser
    await browser.close();
    browser = undefined;

    // Return PDF response - convert Buffer to Uint8Array for proper typing
    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="loan-comparison-${scenarioId}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    // Ensure browser is closed on error
    if (browser) {
      await browser.close();
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}` },
        { status: 400 }
      );
    }

    console.error('PDF generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate PDF' },
      { status: 500 }
    );
  }
}
