'use client';

import { useState, useCallback, useMemo } from 'react';
import { Trash2, Plus } from 'lucide-react';
import type { FeeLine, FeeCategory } from '@/domain/types';
import { generateId } from '@/domain/factories';
import {
  groupFeesByCategory,
  calculateCategoryTotals,
  sumAllFees,
} from '@/finance/fees';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Category display configuration.
 */
interface CategoryConfig {
  key: FeeCategory;
  label: string;
  description: string;
}

const CATEGORY_CONFIG: CategoryConfig[] = [
  {
    key: 'closingCosts',
    label: 'Closing Costs',
    description: 'Lender and third-party fees',
  },
  {
    key: 'prepaids',
    label: 'Prepaids',
    description: 'Taxes, insurance, and prepaid interest',
  },
  {
    key: 'attorney',
    label: 'Attorney Fees',
    description: 'Legal and settlement fees',
  },
  {
    key: 'other',
    label: 'Other Fees',
    description: 'Additional miscellaneous fees',
  },
];

interface FeeEditorProps {
  /** Current fee lines */
  fees: FeeLine[];
  /** Callback when fees change */
  onChange: (fees: FeeLine[]) => void;
  /** Whether the editor is read-only */
  readOnly?: boolean;
}

/**
 * Format a number as currency.
 */
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Parse currency string to number.
 */
function parseCurrencyInput(value: string): number {
  // Remove non-numeric characters except decimal point
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Single fee row component.
 */
interface FeeRowProps {
  fee: FeeLine;
  onUpdate: (id: string, updates: Partial<Pick<FeeLine, 'label' | 'amount'>>) => void;
  onDelete: (id: string) => void;
  readOnly: boolean;
}

function FeeRow({ fee, onUpdate, onDelete, readOnly }: FeeRowProps) {
  const [labelValue, setLabelValue] = useState(fee.label);
  const [amountValue, setAmountValue] = useState(fee.amount.toString());

  const handleLabelBlur = useCallback(() => {
    if (labelValue !== fee.label) {
      onUpdate(fee.id, { label: labelValue });
    }
  }, [fee.id, fee.label, labelValue, onUpdate]);

  const handleAmountBlur = useCallback(() => {
    const parsed = parseCurrencyInput(amountValue);
    if (parsed !== fee.amount) {
      onUpdate(fee.id, { amount: parsed });
    }
    setAmountValue(parsed.toString());
  }, [fee.id, fee.amount, amountValue, onUpdate]);

  const isEditable = fee.editable !== false && !readOnly;

  return (
    <TableRow>
      <TableCell className="w-full">
        {isEditable ? (
          <Input
            type="text"
            value={labelValue}
            onChange={(e) => setLabelValue(e.target.value)}
            onBlur={handleLabelBlur}
            className="h-8"
            aria-label={`Fee label for ${fee.label || 'new fee'}`}
          />
        ) : (
          <span className="px-3">{fee.label}</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {isEditable ? (
          <Input
            type="text"
            inputMode="decimal"
            value={amountValue}
            onChange={(e) => setAmountValue(e.target.value)}
            onBlur={handleAmountBlur}
            className="h-8 w-28 text-right"
            aria-label={`Amount for ${fee.label || 'fee'}`}
          />
        ) : (
          <span className="px-3">{formatCurrency(fee.amount)}</span>
        )}
      </TableCell>
      <TableCell className="w-10">
        {isEditable && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onDelete(fee.id)}
            className="h-8 w-8 p-0 text-destructive hover:text-destructive"
            aria-label={`Delete ${fee.label || 'fee'}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

/**
 * Category section component.
 */
interface FeeCategorySectionProps {
  config: CategoryConfig;
  fees: FeeLine[];
  categoryTotal: number;
  onUpdate: (id: string, updates: Partial<Pick<FeeLine, 'label' | 'amount'>>) => void;
  onDelete: (id: string) => void;
  onAdd: (category: FeeCategory) => void;
  readOnly: boolean;
}

function FeeCategorySection({
  config,
  fees,
  categoryTotal,
  onUpdate,
  onDelete,
  onAdd,
  readOnly,
}: FeeCategorySectionProps) {
  return (
    <div className="space-y-2" data-testid={`fee-section-${config.key}`}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">{config.label}</h3>
          <p className="text-muted-foreground text-xs">{config.description}</p>
        </div>
        <span className="text-sm font-medium">{formatCurrency(categoryTotal)}</span>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Description</TableHead>
            <TableHead className="w-28 text-right">Amount</TableHead>
            <TableHead className="w-10" aria-label="Actions" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {fees.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3} className="text-muted-foreground text-center">
                No fees in this category
              </TableCell>
            </TableRow>
          ) : (
            fees.map((fee) => (
              <FeeRow
                key={fee.id}
                fee={fee}
                onUpdate={onUpdate}
                onDelete={onDelete}
                readOnly={readOnly}
              />
            ))
          )}
        </TableBody>
        {!readOnly && (
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3} className="p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onAdd(config.key)}
                  className="w-full justify-start text-sm"
                  aria-label={`Add ${config.label.toLowerCase()} fee`}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Fee
                </Button>
              </TableCell>
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );
}

/**
 * FeeEditor component for editing fee itemization.
 *
 * Features:
 * - Groups fees by category (Closing Costs, Prepaids, Attorney, Other)
 * - Shows category subtotals and grand total
 * - Add/remove fee lines with deterministic ordering
 * - Currency input formatting
 * - Accessible table semantics
 */
export function FeeEditor({ fees, onChange, readOnly = false }: FeeEditorProps) {
  const groupedFees = useMemo(() => groupFeesByCategory(fees), [fees]);
  const categoryTotals = useMemo(() => calculateCategoryTotals(fees), [fees]);
  const grandTotal = useMemo(() => sumAllFees(fees), [fees]);

  const handleUpdate = useCallback(
    (id: string, updates: Partial<Pick<FeeLine, 'label' | 'amount'>>) => {
      const updatedFees = fees.map((fee) =>
        fee.id === id ? { ...fee, ...updates } : fee
      );
      onChange(updatedFees);
    },
    [fees, onChange]
  );

  const handleDelete = useCallback(
    (id: string) => {
      const updatedFees = fees.filter((fee) => fee.id !== id);
      onChange(updatedFees);
    },
    [fees, onChange]
  );

  const handleAdd = useCallback(
    (category: FeeCategory) => {
      const newFee: FeeLine = {
        id: generateId(),
        label: '',
        amount: 0,
        category,
        editable: true,
      };
      // Maintain deterministic order: append new fees at the end
      onChange([...fees, newFee]);
    },
    [fees, onChange]
  );

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle>Fee Breakdown</CardTitle>
          <div className="text-right">
            <span className="text-muted-foreground text-sm">Grand Total</span>
            <p className="text-xl font-bold" data-testid="grand-total">
              {formatCurrency(grandTotal)}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {CATEGORY_CONFIG.map((config) => (
          <FeeCategorySection
            key={config.key}
            config={config}
            fees={groupedFees[config.key]}
            categoryTotal={categoryTotals[config.key]}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onAdd={handleAdd}
            readOnly={readOnly}
          />
        ))}
      </CardContent>
    </Card>
  );
}
