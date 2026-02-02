'use client';

import Image from 'next/image';
import { Phone, Globe, MapPin } from 'lucide-react';
import type { LOProfile } from '@/domain/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Format phone number for display (basic US format).
 */
function formatPhone(phone: string): string {
  // Remove all non-numeric characters
  const digits = phone.replace(/\D/g, '');

  // Format as (XXX) XXX-XXXX if 10 digits
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  // Format as +X (XXX) XXX-XXXX if 11 digits starting with 1
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }

  // Return original if doesn't match expected format
  return phone;
}

interface LOProfileCardProps {
  /** The loan officer profile to display */
  profile: LOProfile;
  /** Compact mode for sidebar/footer display */
  compact?: boolean;
}

/**
 * LOProfileCard displays loan officer contact information.
 *
 * Features:
 * - Photo display (or placeholder)
 * - Name and NMLS number
 * - Phone, website, and office address
 * - Compact mode for sidebar/footer use
 */
export function LOProfileCard({ profile, compact = false }: LOProfileCardProps) {
  if (compact) {
    return (
      <div
        className="flex items-center gap-3 rounded-lg border p-3"
        data-testid="lo-profile-compact"
      >
        {profile.photoUrl ? (
          <Image
            src={profile.photoUrl}
            alt={`${profile.name} photo`}
            width={48}
            height={48}
            className="rounded-full object-cover"
            data-testid="lo-photo"
          />
        ) : (
          <div
            className="bg-muted text-muted-foreground flex h-12 w-12 items-center justify-center rounded-full text-lg font-semibold"
            data-testid="lo-photo-placeholder"
          >
            {profile.name
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" data-testid="lo-name">
            {profile.name}
          </p>
          <p className="text-muted-foreground text-sm" data-testid="lo-nmls">
            NMLS# {profile.nmls}
          </p>
          <a
            href={`tel:${profile.phone}`}
            className="text-primary text-sm hover:underline"
            data-testid="lo-phone"
          >
            {formatPhone(profile.phone)}
          </a>
        </div>
      </div>
    );
  }

  return (
    <Card data-testid="lo-profile-card">
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-4">
          {profile.photoUrl ? (
            <Image
              src={profile.photoUrl}
              alt={`${profile.name} photo`}
              width={64}
              height={64}
              className="rounded-full object-cover"
              data-testid="lo-photo"
            />
          ) : (
            <div
              className="bg-muted text-muted-foreground flex h-16 w-16 items-center justify-center rounded-full text-xl font-semibold"
              data-testid="lo-photo-placeholder"
            >
              {profile.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-xl font-semibold" data-testid="lo-name">
              {profile.name}
            </p>
            <p className="text-muted-foreground text-sm font-normal" data-testid="lo-nmls">
              NMLS# {profile.nmls}
            </p>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        <div className="flex items-center gap-2" data-testid="lo-phone-row">
          <Phone className="text-muted-foreground h-4 w-4 flex-shrink-0" />
          <a
            href={`tel:${profile.phone}`}
            className="text-primary hover:underline"
            data-testid="lo-phone"
          >
            {formatPhone(profile.phone)}
          </a>
        </div>

        {profile.website && (
          <div className="flex items-center gap-2" data-testid="lo-website-row">
            <Globe className="text-muted-foreground h-4 w-4 flex-shrink-0" />
            <a
              href={profile.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary truncate hover:underline"
              data-testid="lo-website"
            >
              {profile.website.replace(/^https?:\/\//, '')}
            </a>
          </div>
        )}

        <div className="flex items-start gap-2" data-testid="lo-address-row">
          <MapPin className="text-muted-foreground mt-0.5 h-4 w-4 flex-shrink-0" />
          <address
            className="text-muted-foreground not-italic"
            data-testid="lo-address"
          >
            {profile.officeAddress}
          </address>
        </div>
      </CardContent>
    </Card>
  );
}
