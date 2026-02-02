/**
 * Tests for LOProfileCard component.
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LOProfileCard } from './lo-profile-card';
import type { LOProfile } from '@/domain/types';

const mockProfile: LOProfile = {
  id: 'profile-1',
  name: 'John Smith',
  phone: '5551234567',
  website: 'https://example.com',
  nmls: '123456',
  officeAddress: '123 Main Street, Suite 100, Anytown, ST 12345',
  photoUrl: 'https://example.com/photo.jpg',
};

const mockProfileNoPhoto: LOProfile = {
  id: 'profile-2',
  name: 'Jane Doe',
  phone: '5559876543',
  nmls: '654321',
  officeAddress: '456 Oak Ave, Suite 200, Othertown, ST 54321',
};

describe('LOProfileCard', () => {
  describe('full card view', () => {
    it('renders the profile card with all information', () => {
      render(<LOProfileCard profile={mockProfile} />);

      expect(screen.getByTestId('lo-profile-card')).toBeInTheDocument();
      expect(screen.getByTestId('lo-name')).toHaveTextContent('John Smith');
      expect(screen.getByTestId('lo-nmls')).toHaveTextContent('NMLS# 123456');
    });

    it('displays formatted phone number', () => {
      render(<LOProfileCard profile={mockProfile} />);

      const phoneElement = screen.getByTestId('lo-phone');
      expect(phoneElement).toHaveTextContent('(555) 123-4567');
      expect(phoneElement).toHaveAttribute('href', 'tel:5551234567');
    });

    it('displays website when provided', () => {
      render(<LOProfileCard profile={mockProfile} />);

      expect(screen.getByTestId('lo-website-row')).toBeInTheDocument();
      expect(screen.getByTestId('lo-website')).toHaveTextContent('example.com');
      expect(screen.getByTestId('lo-website')).toHaveAttribute(
        'href',
        'https://example.com'
      );
    });

    it('does not display website row when not provided', () => {
      render(<LOProfileCard profile={mockProfileNoPhoto} />);

      expect(screen.queryByTestId('lo-website-row')).not.toBeInTheDocument();
    });

    it('displays office address', () => {
      render(<LOProfileCard profile={mockProfile} />);

      expect(screen.getByTestId('lo-address')).toHaveTextContent(
        '123 Main Street, Suite 100, Anytown, ST 12345'
      );
    });

    it('displays photo when photoUrl provided', () => {
      render(<LOProfileCard profile={mockProfile} />);

      expect(screen.getByTestId('lo-photo')).toBeInTheDocument();
      expect(screen.queryByTestId('lo-photo-placeholder')).not.toBeInTheDocument();
    });

    it('displays placeholder initials when no photo', () => {
      render(<LOProfileCard profile={mockProfileNoPhoto} />);

      expect(screen.queryByTestId('lo-photo')).not.toBeInTheDocument();
      const placeholder = screen.getByTestId('lo-photo-placeholder');
      expect(placeholder).toBeInTheDocument();
      expect(placeholder).toHaveTextContent('JD');
    });
  });

  describe('compact view', () => {
    it('renders compact card', () => {
      render(<LOProfileCard profile={mockProfile} compact />);

      expect(screen.getByTestId('lo-profile-compact')).toBeInTheDocument();
      expect(screen.queryByTestId('lo-profile-card')).not.toBeInTheDocument();
    });

    it('displays name and NMLS in compact view', () => {
      render(<LOProfileCard profile={mockProfile} compact />);

      expect(screen.getByTestId('lo-name')).toHaveTextContent('John Smith');
      expect(screen.getByTestId('lo-nmls')).toHaveTextContent('NMLS# 123456');
    });

    it('displays formatted phone in compact view', () => {
      render(<LOProfileCard profile={mockProfile} compact />);

      const phoneElement = screen.getByTestId('lo-phone');
      expect(phoneElement).toHaveTextContent('(555) 123-4567');
    });

    it('displays photo in compact view when provided', () => {
      render(<LOProfileCard profile={mockProfile} compact />);

      expect(screen.getByTestId('lo-photo')).toBeInTheDocument();
    });

    it('displays placeholder initials in compact view when no photo', () => {
      render(<LOProfileCard profile={mockProfileNoPhoto} compact />);

      const placeholder = screen.getByTestId('lo-photo-placeholder');
      expect(placeholder).toBeInTheDocument();
      expect(placeholder).toHaveTextContent('JD');
    });
  });

  describe('phone formatting', () => {
    it('formats 10 digit phone as (XXX) XXX-XXXX', () => {
      const profile: LOProfile = {
        ...mockProfile,
        phone: '1234567890',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-phone')).toHaveTextContent('(123) 456-7890');
    });

    it('formats 11 digit phone starting with 1 as +1 (XXX) XXX-XXXX', () => {
      const profile: LOProfile = {
        ...mockProfile,
        phone: '11234567890',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-phone')).toHaveTextContent('+1 (123) 456-7890');
    });

    it('returns original phone if format not recognized', () => {
      const profile: LOProfile = {
        ...mockProfile,
        phone: '123-456',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-phone')).toHaveTextContent('123-456');
    });

    it('strips non-numeric characters before formatting', () => {
      const profile: LOProfile = {
        ...mockProfile,
        phone: '(555) 123-4567',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-phone')).toHaveTextContent('(555) 123-4567');
    });
  });

  describe('initials generation', () => {
    it('generates two letter initials from first and last name', () => {
      const profile: LOProfile = {
        ...mockProfileNoPhoto,
        name: 'John Smith',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-photo-placeholder')).toHaveTextContent('JS');
    });

    it('generates initials from single name', () => {
      const profile: LOProfile = {
        ...mockProfileNoPhoto,
        name: 'John',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-photo-placeholder')).toHaveTextContent('J');
    });

    it('limits initials to two characters for multiple names', () => {
      const profile: LOProfile = {
        ...mockProfileNoPhoto,
        name: 'John Paul Smith Jr',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-photo-placeholder')).toHaveTextContent('JP');
    });

    it('uppercases initials', () => {
      const profile: LOProfile = {
        ...mockProfileNoPhoto,
        name: 'john smith',
      };
      render(<LOProfileCard profile={profile} />);

      expect(screen.getByTestId('lo-photo-placeholder')).toHaveTextContent('JS');
    });
  });

  describe('link attributes', () => {
    it('phone link has tel: protocol', () => {
      render(<LOProfileCard profile={mockProfile} />);

      const phoneLink = screen.getByTestId('lo-phone');
      expect(phoneLink.tagName).toBe('A');
      expect(phoneLink).toHaveAttribute('href', 'tel:5551234567');
    });

    it('website link opens in new tab', () => {
      render(<LOProfileCard profile={mockProfile} />);

      const websiteLink = screen.getByTestId('lo-website');
      expect(websiteLink).toHaveAttribute('target', '_blank');
      expect(websiteLink).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });
});
