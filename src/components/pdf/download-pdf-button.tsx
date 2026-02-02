'use client';

/**
 * Download PDF button component.
 * Triggers PDF generation and download for a scenario.
 */

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DownloadPDFButtonProps {
  /** Scenario ID for LO access */
  scenarioId?: string;
  /** Share token for customer access */
  token?: string;
  /** Button variant */
  variant?: 'default' | 'outline' | 'secondary';
  /** Button size */
  size?: 'default' | 'sm' | 'lg';
  /** Additional class names */
  className?: string;
}

export function DownloadPDFButton({
  scenarioId,
  token,
  variant = 'outline',
  size = 'default',
  className,
}: DownloadPDFButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!scenarioId && !token) {
      setError('Missing scenario ID or token');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Build the API URL
      const params = new URLSearchParams();
      if (token) {
        params.set('token', token);
      } else if (scenarioId) {
        params.set('scenarioId', scenarioId);
      }

      const response = await fetch(`/api/pdf?${params.toString()}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate PDF');
      }

      // Get the PDF blob
      const blob = await response.blob();

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `loan-comparison-${scenarioId || 'document'}.pdf`;

      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Cleanup
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF download error:', err);
      setError(err instanceof Error ? err.message : 'Failed to download PDF');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <Button
        variant={variant}
        size={size}
        onClick={handleDownload}
        disabled={isLoading}
        className={className}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Generating PDF...
          </>
        ) : (
          <>
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </>
        )}
      </Button>
      {error && (
        <p className="text-destructive mt-2 text-sm">{error}</p>
      )}
    </div>
  );
}
