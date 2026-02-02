/**
 * Tests for DownloadPDFButton component.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DownloadPDFButton } from './download-pdf-button';

// Tests that don't require mocking document.createElement
describe('DownloadPDFButton', () => {
  const originalFetch = global.fetch;
  const mockFetch = vi.fn();

  beforeEach(() => {
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockFetch.mockReset();
    global.fetch = originalFetch;
  });

  it('renders download button', () => {
    render(<DownloadPDFButton scenarioId="test-scenario" />);

    expect(screen.getByRole('button')).toHaveTextContent('Download PDF');
  });

  it('renders with custom variant and size', () => {
    render(
      <DownloadPDFButton scenarioId="test-scenario" variant="default" size="lg" />
    );

    const button = screen.getByRole('button');
    expect(button).toBeInTheDocument();
  });

  it('shows loading state when downloading', async () => {
    mockFetch.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                ok: true,
                blob: () => Promise.resolve(new Blob(['test'])),
              }),
            100
          )
        )
    );

    render(<DownloadPDFButton scenarioId="test-scenario" />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    expect(await screen.findByText(/Generating PDF/)).toBeInTheDocument();
    expect(button).toBeDisabled();
  });

  it('calls API with scenarioId parameter', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['test'])),
    });

    render(<DownloadPDFButton scenarioId="my-scenario-123" />);

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/pdf?scenarioId=my-scenario-123');
    });
  });

  it('calls API with token parameter', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['test'])),
    });

    render(<DownloadPDFButton token="my-token-abc" />);

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/pdf?token=my-token-abc');
    });
  });

  it('prefers token over scenarioId when both provided', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['test'])),
    });

    render(<DownloadPDFButton scenarioId="scenario-123" token="token-abc" />);

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/pdf?token=token-abc');
    });
  });

  it('shows error when missing both scenarioId and token', async () => {
    render(<DownloadPDFButton />);

    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText(/Missing scenario ID or token/)).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('shows error when API returns error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: 'Scenario not found' }),
    });

    render(<DownloadPDFButton scenarioId="invalid-scenario" />);

    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText(/Scenario not found/)).toBeInTheDocument();
  });

  it('shows generic error when API fails without message', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({}),
    });

    render(<DownloadPDFButton scenarioId="test-scenario" />);

    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText(/Failed to generate PDF/)).toBeInTheDocument();
  });

  it('shows error when fetch throws', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'));

    render(<DownloadPDFButton scenarioId="test-scenario" />);

    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText(/Network error/)).toBeInTheDocument();
  });

  it('resets to initial state after successful download', async () => {
    const pdfBlob = new Blob(['test pdf content'], { type: 'application/pdf' });
    mockFetch.mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(pdfBlob),
    });

    render(<DownloadPDFButton scenarioId="test-scenario" />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(button).not.toBeDisabled();
      expect(button).toHaveTextContent('Download PDF');
    });
  });

  it('accepts custom className', () => {
    render(<DownloadPDFButton scenarioId="test-scenario" className="custom-class" />);

    const button = screen.getByRole('button');
    expect(button).toHaveClass('custom-class');
  });
});
