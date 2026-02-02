'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { LOProfile } from '@/domain/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  profileFormSchema,
  type ProfileFormValues,
  domainProfileToFormValues,
  formValuesToProfileInput,
} from './profile-form-schema';
import { updateProfile, createProfile } from '@/app/settings/actions';

interface ProfileFormProps {
  /** Existing profile to edit, or undefined for new profile */
  profile?: LOProfile;
  /** Profile ID for updates */
  profileId?: string;
  /** Email for new profile creation */
  email?: string;
  /** Callback after successful save */
  onSave?: (profile: LOProfile) => void;
}

/**
 * ProfileForm for editing LO profile information.
 *
 * Features:
 * - Name, phone, website, NMLS, address, photo URL fields
 * - Phone format validation
 * - Required field validation for NMLS
 * - Autosave support via onSave callback
 */
export function ProfileForm({
  profile,
  profileId,
  email,
  onSave,
}: ProfileFormProps) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: profile
      ? domainProfileToFormValues(profile)
      : {
          name: '',
          phone: '',
          website: '',
          nmls: '',
          officeAddress: '',
          photoUrl: '',
        },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: ProfileFormValues) {
    const input = formValuesToProfileInput(values);

    try {
      let result;

      if (profileId) {
        // Update existing profile
        result = await updateProfile(profileId, input);
      } else {
        // Create new profile
        result = await createProfile({
          ...input,
          email: email ?? 'demo@loanworksheet.com',
        });
      }

      if (result.success) {
        toast.success('Profile saved successfully');
        onSave?.(result.data);
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error('Failed to save profile');
    }
  }

  return (
    <Card data-testid="profile-form-card">
      <CardHeader className="border-b">
        <CardTitle>Loan Officer Profile</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="John Smith"
                        {...field}
                        data-testid="profile-name-input"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="nmls"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NMLS Number *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="123456"
                        {...field}
                        data-testid="profile-nmls-input"
                      />
                    </FormControl>
                    <FormDescription>Your unique NMLS identifier</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="(555) 123-4567"
                        type="tel"
                        {...field}
                        data-testid="profile-phone-input"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="website"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Website</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://example.com"
                        type="url"
                        {...field}
                        data-testid="profile-website-input"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="officeAddress"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Office Address *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="123 Main Street, Suite 100&#10;Anytown, ST 12345"
                      rows={3}
                      {...field}
                      data-testid="profile-address-input"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="photoUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Photo URL</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="https://example.com/photo.jpg"
                      type="url"
                      {...field}
                      data-testid="profile-photo-input"
                    />
                  </FormControl>
                  <FormDescription>
                    URL to your profile photo (direct link to image)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting}
                data-testid="profile-submit-button"
              >
                {isSubmitting ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
