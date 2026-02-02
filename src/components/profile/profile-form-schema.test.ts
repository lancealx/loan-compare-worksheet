/**
 * Tests for profile form schema and utilities.
 */

import { describe, it, expect } from 'vitest';
import {
  profileFormSchema,
  defaultProfileFormValues,
  domainProfileToFormValues,
  formValuesToProfileInput,
} from './profile-form-schema';
import type { LOProfile } from '@/domain/types';

describe('profileFormSchema', () => {
  describe('valid inputs', () => {
    it('validates a complete profile', () => {
      const input = {
        name: 'John Smith',
        phone: '(555) 123-4567',
        website: 'https://example.com',
        nmls: '123456',
        officeAddress: '123 Main St, Anytown, ST 12345',
        photoUrl: 'https://example.com/photo.jpg',
      };

      const result = profileFormSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(input);
      }
    });

    it('validates profile with optional fields empty', () => {
      const input = {
        name: 'John Smith',
        phone: '5551234567',
        website: '',
        nmls: '123456',
        officeAddress: '123 Main St',
        photoUrl: '',
      };

      const result = profileFormSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('validates profile with optional fields omitted', () => {
      const input = {
        name: 'John Smith',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: '123 Main St',
      };

      const result = profileFormSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });

  describe('phone format validation', () => {
    it('accepts (XXX) XXX-XXXX format', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '(555) 123-4567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('accepts XXX-XXX-XXXX format', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '555-123-4567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('accepts XXX.XXX.XXXX format', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '555.123.4567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('accepts 10 digit format without separators', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('accepts +1 format', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '+1 555-123-4567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid phone format - too short', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '12345',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid phone');
      }
    });

    it('rejects invalid phone format - letters', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '555-ABC-1234',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('NMLS validation', () => {
    it('accepts 4 digit NMLS', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '1234',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('accepts 12 digit NMLS', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456789012',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(true);
    });

    it('rejects NMLS shorter than 4 digits', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('NMLS');
      }
    });

    it('rejects NMLS longer than 12 digits', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '1234567890123',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
    });

    it('rejects NMLS with letters', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: 'ABC123',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('required fields', () => {
    it('requires name', () => {
      const result = profileFormSchema.safeParse({
        name: '',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Name is required');
      }
    });

    it('requires phone', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
    });

    it('requires NMLS', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
    });

    it('requires office address', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: '',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('length limits', () => {
    it('rejects name over 100 characters', () => {
      const result = profileFormSchema.safeParse({
        name: 'A'.repeat(101),
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('100 characters');
      }
    });

    it('rejects address over 300 characters', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'A'.repeat(301),
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('300 characters');
      }
    });
  });

  describe('URL validation', () => {
    it('validates correct website URL', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
        website: 'https://example.com',
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid website URL', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
        website: 'not-a-url',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid website URL');
      }
    });

    it('validates correct photo URL', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
        photoUrl: 'https://example.com/photo.jpg',
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid photo URL', () => {
      const result = profileFormSchema.safeParse({
        name: 'Test',
        phone: '5551234567',
        nmls: '123456',
        officeAddress: 'Address',
        photoUrl: 'not-a-url',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid photo URL');
      }
    });
  });
});

describe('defaultProfileFormValues', () => {
  it('has all required fields as empty strings', () => {
    expect(defaultProfileFormValues).toEqual({
      name: '',
      phone: '',
      website: '',
      nmls: '',
      officeAddress: '',
      photoUrl: '',
    });
  });
});

describe('domainProfileToFormValues', () => {
  it('converts domain profile to form values', () => {
    const profile: LOProfile = {
      id: 'profile-1',
      name: 'John Smith',
      phone: '(555) 123-4567',
      website: 'https://example.com',
      nmls: '123456',
      officeAddress: '123 Main St',
      photoUrl: 'https://example.com/photo.jpg',
    };

    const result = domainProfileToFormValues(profile);

    expect(result).toEqual({
      name: 'John Smith',
      phone: '(555) 123-4567',
      website: 'https://example.com',
      nmls: '123456',
      officeAddress: '123 Main St',
      photoUrl: 'https://example.com/photo.jpg',
    });
  });

  it('converts undefined optional fields to empty strings', () => {
    const profile: LOProfile = {
      id: 'profile-1',
      name: 'John Smith',
      phone: '(555) 123-4567',
      nmls: '123456',
      officeAddress: '123 Main St',
    };

    const result = domainProfileToFormValues(profile);

    expect(result.website).toBe('');
    expect(result.photoUrl).toBe('');
  });
});

describe('formValuesToProfileInput', () => {
  it('converts form values to profile input', () => {
    const formValues = {
      name: 'John Smith',
      phone: '(555) 123-4567',
      website: 'https://example.com',
      nmls: '123456',
      officeAddress: '123 Main St',
      photoUrl: 'https://example.com/photo.jpg',
    };

    const result = formValuesToProfileInput(formValues);

    expect(result).toEqual({
      name: 'John Smith',
      phone: '(555) 123-4567',
      website: 'https://example.com',
      nmls: '123456',
      officeAddress: '123 Main St',
      photoUrl: 'https://example.com/photo.jpg',
    });
  });

  it('converts empty optional strings to undefined', () => {
    const formValues = {
      name: 'John Smith',
      phone: '(555) 123-4567',
      website: '',
      nmls: '123456',
      officeAddress: '123 Main St',
      photoUrl: '',
    };

    const result = formValuesToProfileInput(formValues);

    expect(result.website).toBeUndefined();
    expect(result.photoUrl).toBeUndefined();
  });
});
