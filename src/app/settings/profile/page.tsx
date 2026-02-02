import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getOrCreateDefaultProfile } from '@/app/settings/actions';
import { ProfileForm } from '@/components/profile';
import { LOProfileCard } from '@/components/profile';
import { Button } from '@/components/ui/button';

/**
 * Profile settings page for editing LO profile information.
 * Shows a preview of the profile card alongside the edit form.
 */
export default async function ProfileSettingsPage() {
  // Get or create a default profile for demo purposes
  const result = await getOrCreateDefaultProfile();

  if (!result.success) {
    return (
      <main className="container mx-auto max-w-4xl px-4 py-8">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <h2 className="font-semibold">Error loading profile</h2>
          <p className="text-sm">{result.error}</p>
        </div>
      </main>
    );
  }

  const profile = result.data;

  return (
    <main className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <Button variant="ghost" asChild className="mb-4">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Home
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">Profile Settings</h1>
        <p className="text-muted-foreground">
          Manage your loan officer profile information that appears on customer-facing
          documents.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Profile Form */}
        <div className="lg:col-span-2">
          <ProfileForm profile={profile} profileId={profile.id} />
        </div>

        {/* Profile Preview */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Preview</h2>
          <div className="space-y-4">
            <div>
              <p className="text-muted-foreground mb-2 text-sm">Full View</p>
              <LOProfileCard profile={profile} />
            </div>
            <div>
              <p className="text-muted-foreground mb-2 text-sm">Compact View</p>
              <LOProfileCard profile={profile} compact />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
