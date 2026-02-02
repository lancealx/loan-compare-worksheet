'use server';

/**
 * Server actions for LO profile persistence.
 * Handles CRUD operations for loan officer profiles.
 */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/server/db';
import type { LOProfile } from '@/domain/types';

// ============================================================================
// Zod Schemas for Action Payloads
// ============================================================================

const phoneRegex = /^(\+1)?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/;

const profileInputSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  phone: z.string().min(1, 'Phone number is required').regex(phoneRegex, 'Invalid phone format'),
  website: z.string().url('Invalid website URL').optional().or(z.literal('')),
  nmls: z.string().min(1, 'NMLS number is required').regex(/^\d{4,12}$/, 'Invalid NMLS format'),
  officeAddress: z.string().min(1, 'Office address is required').max(300),
  photoUrl: z.string().url('Invalid photo URL').optional().or(z.literal('')),
});

const createProfileInputSchema = profileInputSchema.extend({
  email: z.string().email('Invalid email'),
});

const updateProfileInputSchema = profileInputSchema.partial();

export type ProfileInput = z.infer<typeof profileInputSchema>;
export type CreateProfileInput = z.infer<typeof createProfileInputSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileInputSchema>;

// ============================================================================
// Result Types
// ============================================================================

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Convert database profile to domain type.
 */
function dbProfileToDomain(dbProfile: {
  id: string;
  email: string;
  name: string;
  phone: string;
  website: string | null;
  nmls: string;
  officeAddress: string;
  photoUrl: string | null;
}): LOProfile {
  return {
    id: dbProfile.id,
    name: dbProfile.name,
    phone: dbProfile.phone,
    website: dbProfile.website ?? undefined,
    nmls: dbProfile.nmls,
    officeAddress: dbProfile.officeAddress,
    photoUrl: dbProfile.photoUrl ?? undefined,
  };
}

// ============================================================================
// Server Actions
// ============================================================================

/**
 * Get a profile by ID.
 */
export async function getProfile(profileId: string): Promise<ActionResult<LOProfile>> {
  try {
    const profile = await prisma.lOProfile.findUnique({
      where: { id: profileId },
    });

    if (!profile) {
      return { success: false, error: 'Profile not found' };
    }

    return { success: true, data: dbProfileToDomain(profile) };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get a profile by email.
 */
export async function getProfileByEmail(
  email: string
): Promise<ActionResult<LOProfile>> {
  try {
    const profile = await prisma.lOProfile.findUnique({
      where: { email },
    });

    if (!profile) {
      return { success: false, error: 'Profile not found' };
    }

    return { success: true, data: dbProfileToDomain(profile) };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Create a new LO profile.
 */
export async function createProfile(
  input: CreateProfileInput
): Promise<ActionResult<LOProfile>> {
  try {
    const validated = createProfileInputSchema.parse(input);

    const profile = await prisma.lOProfile.create({
      data: {
        email: validated.email,
        name: validated.name,
        phone: validated.phone,
        website: validated.website || null,
        nmls: validated.nmls,
        officeAddress: validated.officeAddress,
        photoUrl: validated.photoUrl || null,
      },
    });

    revalidatePath('/settings/profile');
    return { success: true, data: dbProfileToDomain(profile) };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}`,
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Update an existing LO profile.
 */
export async function updateProfile(
  profileId: string,
  input: UpdateProfileInput
): Promise<ActionResult<LOProfile>> {
  try {
    const validated = updateProfileInputSchema.parse(input);

    // Build update data, only including defined fields
    const updateData: Record<string, unknown> = {};

    if (validated.name !== undefined) updateData.name = validated.name;
    if (validated.phone !== undefined) updateData.phone = validated.phone;
    if (validated.website !== undefined)
      updateData.website = validated.website || null;
    if (validated.nmls !== undefined) updateData.nmls = validated.nmls;
    if (validated.officeAddress !== undefined)
      updateData.officeAddress = validated.officeAddress;
    if (validated.photoUrl !== undefined)
      updateData.photoUrl = validated.photoUrl || null;

    const profile = await prisma.lOProfile.update({
      where: { id: profileId },
      data: updateData,
    });

    revalidatePath('/settings/profile');
    return { success: true, data: dbProfileToDomain(profile) };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Validation error: ${error.issues.map((e) => e.message).join(', ')}`,
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Delete an LO profile.
 */
export async function deleteProfile(profileId: string): Promise<ActionResult<void>> {
  try {
    await prisma.lOProfile.delete({
      where: { id: profileId },
    });

    revalidatePath('/settings/profile');
    return { success: true, data: undefined };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get or create a profile for the current session.
 * For MVP, uses a default email if none provided.
 */
export async function getOrCreateDefaultProfile(
  email: string = 'demo@loanworksheet.com'
): Promise<ActionResult<LOProfile>> {
  try {
    // Try to find existing profile
    let profile = await prisma.lOProfile.findUnique({
      where: { email },
    });

    // If not found, create a default profile
    if (!profile) {
      profile = await prisma.lOProfile.create({
        data: {
          email,
          name: 'Demo Loan Officer',
          phone: '5551234567',
          nmls: '123456',
          officeAddress: '123 Main Street, Suite 100, Anytown, ST 12345',
        },
      });
    }

    revalidatePath('/settings/profile');
    return { success: true, data: dbProfileToDomain(profile) };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
