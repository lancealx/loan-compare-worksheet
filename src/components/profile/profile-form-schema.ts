/**
 * Zod schemas for LO profile form validation.
 * Handles phone format validation and required fields.
 */

import { z } from 'zod';

/**
 * US phone number regex pattern.
 * Accepts formats: (XXX) XXX-XXXX, XXX-XXX-XXXX, XXX.XXX.XXXX, XXXXXXXXXX
 */
const phoneRegex = /^(\+1)?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/;

/**
 * Profile form schema with phone format validation.
 */
export const profileFormSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or less'),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(phoneRegex, 'Invalid phone number format. Use (XXX) XXX-XXXX or similar.'),
  website: z
    .string()
    .url('Invalid website URL')
    .optional()
    .or(z.literal('')),
  nmls: z
    .string()
    .min(1, 'NMLS number is required')
    .regex(/^\d{4,12}$/, 'NMLS number must be 4-12 digits'),
  officeAddress: z
    .string()
    .min(1, 'Office address is required')
    .max(300, 'Address must be 300 characters or less'),
  photoUrl: z
    .string()
    .url('Invalid photo URL')
    .optional()
    .or(z.literal('')),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

/**
 * Default values for a new profile form.
 */
export const defaultProfileFormValues: ProfileFormValues = {
  name: '',
  phone: '',
  website: '',
  nmls: '',
  officeAddress: '',
  photoUrl: '',
};

/**
 * Convert domain LOProfile to form values.
 */
export function domainProfileToFormValues(profile: {
  name: string;
  phone: string;
  website?: string;
  nmls: string;
  officeAddress: string;
  photoUrl?: string;
}): ProfileFormValues {
  return {
    name: profile.name,
    phone: profile.phone,
    website: profile.website ?? '',
    nmls: profile.nmls,
    officeAddress: profile.officeAddress,
    photoUrl: profile.photoUrl ?? '',
  };
}

/**
 * Convert form values to domain format for saving.
 * Transforms empty optional strings to undefined.
 */
export function formValuesToProfileInput(values: ProfileFormValues) {
  return {
    name: values.name,
    phone: values.phone,
    website: values.website || undefined,
    nmls: values.nmls,
    officeAddress: values.officeAddress,
    photoUrl: values.photoUrl || undefined,
  };
}
