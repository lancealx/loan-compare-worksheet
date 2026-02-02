/**
 * Tests for ProfileForm component.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProfileForm } from './profile-form';
import type { LOProfile } from '@/domain/types';

// Mock the server actions
vi.mock('@/app/settings/actions', () => ({
  updateProfile: vi.fn(),
  createProfile: vi.fn(),
}));

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const mockProfile: LOProfile = {
  id: 'profile-1',
  name: 'John Smith',
  phone: '(555) 123-4567',
  website: 'https://example.com',
  nmls: '123456',
  officeAddress: '123 Main Street, Suite 100, Anytown, ST 12345',
  photoUrl: 'https://example.com/photo.jpg',
};

describe('ProfileForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders the form card', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-form-card')).toBeInTheDocument();
      expect(screen.getByText('Loan Officer Profile')).toBeInTheDocument();
    });

    it('renders all form fields', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-name-input')).toBeInTheDocument();
      expect(screen.getByTestId('profile-phone-input')).toBeInTheDocument();
      expect(screen.getByTestId('profile-website-input')).toBeInTheDocument();
      expect(screen.getByTestId('profile-nmls-input')).toBeInTheDocument();
      expect(screen.getByTestId('profile-address-input')).toBeInTheDocument();
      expect(screen.getByTestId('profile-photo-input')).toBeInTheDocument();
    });

    it('renders submit button', () => {
      render(<ProfileForm />);

      const button = screen.getByTestId('profile-submit-button');
      expect(button).toBeInTheDocument();
      expect(button).toHaveTextContent('Save Profile');
    });

    it('shows required field indicators', () => {
      render(<ProfileForm />);

      expect(screen.getByText('Name *')).toBeInTheDocument();
      expect(screen.getByText('Phone *')).toBeInTheDocument();
      expect(screen.getByText('NMLS Number *')).toBeInTheDocument();
      expect(screen.getByText('Office Address *')).toBeInTheDocument();
      expect(screen.getByText('Website')).toBeInTheDocument();
      expect(screen.getByText('Photo URL')).toBeInTheDocument();
    });
  });

  describe('default values', () => {
    it('populates form with profile data when provided', () => {
      render(<ProfileForm profile={mockProfile} profileId={mockProfile.id} />);

      expect(screen.getByTestId('profile-name-input')).toHaveValue('John Smith');
      expect(screen.getByTestId('profile-phone-input')).toHaveValue('(555) 123-4567');
      expect(screen.getByTestId('profile-website-input')).toHaveValue('https://example.com');
      expect(screen.getByTestId('profile-nmls-input')).toHaveValue('123456');
      expect(screen.getByTestId('profile-address-input')).toHaveValue(
        '123 Main Street, Suite 100, Anytown, ST 12345'
      );
      expect(screen.getByTestId('profile-photo-input')).toHaveValue(
        'https://example.com/photo.jpg'
      );
    });

    it('starts with empty values when no profile provided', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-name-input')).toHaveValue('');
      expect(screen.getByTestId('profile-phone-input')).toHaveValue('');
      expect(screen.getByTestId('profile-website-input')).toHaveValue('');
      expect(screen.getByTestId('profile-nmls-input')).toHaveValue('');
      expect(screen.getByTestId('profile-address-input')).toHaveValue('');
      expect(screen.getByTestId('profile-photo-input')).toHaveValue('');
    });
  });

  describe('form validation', () => {
    it('shows error when name is empty on submit', async () => {
      const user = userEvent.setup();
      render(<ProfileForm />);

      // Fill required fields except name
      await user.type(screen.getByTestId('profile-phone-input'), '(555) 123-4567');
      await user.type(screen.getByTestId('profile-nmls-input'), '123456');
      await user.type(screen.getByTestId('profile-address-input'), '123 Main St');

      await user.click(screen.getByTestId('profile-submit-button'));

      await waitFor(() => {
        expect(screen.getByText('Name is required')).toBeInTheDocument();
      });
    });

    it('shows error for invalid phone format', async () => {
      const user = userEvent.setup();
      render(<ProfileForm />);

      await user.type(screen.getByTestId('profile-name-input'), 'John Smith');
      await user.type(screen.getByTestId('profile-phone-input'), '12345');
      await user.type(screen.getByTestId('profile-nmls-input'), '123456');
      await user.type(screen.getByTestId('profile-address-input'), '123 Main St');

      await user.click(screen.getByTestId('profile-submit-button'));

      await waitFor(() => {
        expect(screen.getByText(/Invalid phone/)).toBeInTheDocument();
      });
    });

    it('shows error for invalid NMLS format', async () => {
      const user = userEvent.setup();
      render(<ProfileForm />);

      await user.type(screen.getByTestId('profile-name-input'), 'John Smith');
      await user.type(screen.getByTestId('profile-phone-input'), '(555) 123-4567');
      await user.type(screen.getByTestId('profile-nmls-input'), '12');
      await user.type(screen.getByTestId('profile-address-input'), '123 Main St');

      await user.click(screen.getByTestId('profile-submit-button'));

      await waitFor(() => {
        expect(screen.getByText(/NMLS number must be 4-12 digits/)).toBeInTheDocument();
      });
    });

    it('validates website URL field has url type for browser validation', () => {
      // The website field relies on browser URL validation (type="url")
      // combined with Zod schema validation which is tested in profile-form-schema.test.ts
      // Here we verify the field is set up correctly for browser validation
      render(<ProfileForm />);

      const websiteInput = screen.getByTestId('profile-website-input');
      expect(websiteInput).toHaveAttribute('type', 'url');
    });
  });

  describe('user interaction', () => {
    it('allows typing in all fields', async () => {
      const user = userEvent.setup();
      render(<ProfileForm />);

      await user.type(screen.getByTestId('profile-name-input'), 'Test Name');
      await user.type(screen.getByTestId('profile-phone-input'), '5551234567');
      await user.type(screen.getByTestId('profile-website-input'), 'https://test.com');
      await user.type(screen.getByTestId('profile-nmls-input'), '654321');
      await user.type(screen.getByTestId('profile-address-input'), 'Test Address');
      await user.type(screen.getByTestId('profile-photo-input'), 'https://test.com/photo.jpg');

      expect(screen.getByTestId('profile-name-input')).toHaveValue('Test Name');
      expect(screen.getByTestId('profile-phone-input')).toHaveValue('5551234567');
      expect(screen.getByTestId('profile-website-input')).toHaveValue('https://test.com');
      expect(screen.getByTestId('profile-nmls-input')).toHaveValue('654321');
      expect(screen.getByTestId('profile-address-input')).toHaveValue('Test Address');
      expect(screen.getByTestId('profile-photo-input')).toHaveValue(
        'https://test.com/photo.jpg'
      );
    });

    it('clears existing values when editing', async () => {
      const user = userEvent.setup();
      render(<ProfileForm profile={mockProfile} profileId={mockProfile.id} />);

      const nameInput = screen.getByTestId('profile-name-input');
      await user.clear(nameInput);
      await user.type(nameInput, 'New Name');

      expect(nameInput).toHaveValue('New Name');
    });
  });

  describe('form placeholders', () => {
    it('shows appropriate placeholders', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-name-input')).toHaveAttribute(
        'placeholder',
        'John Smith'
      );
      expect(screen.getByTestId('profile-phone-input')).toHaveAttribute(
        'placeholder',
        '(555) 123-4567'
      );
      expect(screen.getByTestId('profile-website-input')).toHaveAttribute(
        'placeholder',
        'https://example.com'
      );
      expect(screen.getByTestId('profile-nmls-input')).toHaveAttribute(
        'placeholder',
        '123456'
      );
      expect(screen.getByTestId('profile-photo-input')).toHaveAttribute(
        'placeholder',
        'https://example.com/photo.jpg'
      );
    });
  });

  describe('input types', () => {
    it('phone input has tel type', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-phone-input')).toHaveAttribute('type', 'tel');
    });

    it('website input has url type', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-website-input')).toHaveAttribute('type', 'url');
    });

    it('photo URL input has url type', () => {
      render(<ProfileForm />);

      expect(screen.getByTestId('profile-photo-input')).toHaveAttribute('type', 'url');
    });
  });

  describe('form descriptions', () => {
    it('shows NMLS description', () => {
      render(<ProfileForm />);

      expect(screen.getByText('Your unique NMLS identifier')).toBeInTheDocument();
    });

    it('shows photo URL description', () => {
      render(<ProfileForm />);

      expect(
        screen.getByText('URL to your profile photo (direct link to image)')
      ).toBeInTheDocument();
    });
  });
});
