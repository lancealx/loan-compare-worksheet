'use client';

import { useCallback, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import type { ActionResult } from '@/app/quotes/actions';

/**
 * Options for the useAutosave hook.
 */
export interface UseAutosaveOptions<T> {
  /** Debounce delay in milliseconds (default: 1000) */
  debounceMs?: number;
  /** Callback to execute the save operation */
  onSave: (data: T) => Promise<ActionResult<unknown>>;
  /** Called when save succeeds */
  onSuccess?: () => void;
  /** Called when save fails */
  onError?: (error: string) => void;
  /** Show toast notifications (default: true) */
  showToasts?: boolean;
}

/**
 * Hook for autosaving form data with debounce.
 *
 * Returns a save function that can be called on form changes.
 * The actual save is debounced to avoid excessive API calls.
 */
export function useAutosave<T>(options: UseAutosaveOptions<T>) {
  const {
    debounceMs = 1000,
    onSave,
    onSuccess,
    onError,
    showToasts = true,
  } = options;

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingDataRef = useRef<T | null>(null);
  const isSavingRef = useRef(false);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const executeSave = useCallback(
    async (data: T) => {
      if (isSavingRef.current) {
        // Queue this data for after current save completes
        pendingDataRef.current = data;
        return;
      }

      isSavingRef.current = true;

      try {
        const result = await onSave(data);

        if (result.success) {
          if (showToasts) {
            toast.success('Changes saved', { duration: 2000 });
          }
          onSuccess?.();
        } else {
          if (showToasts) {
            toast.error(`Failed to save: ${result.error}`, { duration: 4000 });
          }
          onError?.(result.error);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        if (showToasts) {
          toast.error(`Failed to save: ${errorMessage}`, { duration: 4000 });
        }
        onError?.(errorMessage);
      } finally {
        isSavingRef.current = false;

        // If there's pending data, save it
        if (pendingDataRef.current) {
          const pending = pendingDataRef.current;
          pendingDataRef.current = null;
          executeSave(pending);
        }
      }
    },
    [onSave, onSuccess, onError, showToasts]
  );

  const save = useCallback(
    (data: T) => {
      // Clear any existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Set up debounced save
      timeoutRef.current = setTimeout(() => {
        executeSave(data);
      }, debounceMs);
    },
    [executeSave, debounceMs]
  );

  /**
   * Force immediate save without debounce.
   */
  const saveNow = useCallback(
    (data: T) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      executeSave(data);
    },
    [executeSave]
  );

  /**
   * Cancel any pending save.
   */
  const cancel = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  return { save, saveNow, cancel };
}
