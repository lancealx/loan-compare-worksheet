'use client';

import { useEffect, useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  quoteFormSchema,
  type QuoteFormValues,
  transactionTypes,
  transactionTypeLabels,
  loanPrograms,
  loanProgramLabels,
  termOptions,
  buydownOptions,
  buydownLabels,
} from './quote-form-schema';

interface QuoteFormProps {
  /** Default values for the form */
  defaultValues: QuoteFormValues;
  /** Callback when form values change */
  onChange?: (values: QuoteFormValues) => void;
  /** Badges to show in the header (e.g., "Best Payment") */
  badges?: Array<{ label: string; variant?: 'default' | 'secondary' | 'destructive' | 'outline' }>;
  /** Whether this form is read-only */
  readOnly?: boolean;
}

export function QuoteForm({ defaultValues, onChange, badges, readOnly = false }: QuoteFormProps) {
  const form = useForm<QuoteFormValues>({
    resolver: zodResolver(quoteFormSchema),
    defaultValues,
    mode: 'onChange',
  });

  const transactionType = useWatch({ control: form.control, name: 'transactionType' });
  const salesPrice = useWatch({ control: form.control, name: 'salesPrice' });
  const downPayment = useWatch({ control: form.control, name: 'downPayment' });
  const overrideLoanAmount = useWatch({ control: form.control, name: 'overrideLoanAmount' });

  // Derive loan amount when salesPrice/downPayment change and not overriding
  useEffect(() => {
    if (transactionType === 'purchase' && !overrideLoanAmount) {
      const derived = (salesPrice ?? 0) - (downPayment ?? 0);
      if (derived >= 0) {
        form.setValue('loanAmount', derived, { shouldValidate: true });
      }
    }
  }, [salesPrice, downPayment, overrideLoanAmount, transactionType, form]);

  // Watch all values and notify parent
  const allValues = useWatch({ control: form.control });
  const debouncedOnChange = useCallback(
    (values: QuoteFormValues) => {
      onChange?.(values);
    },
    [onChange]
  );

  useEffect(() => {
    if (onChange && allValues) {
      const timeout = setTimeout(() => {
        debouncedOnChange(allValues as QuoteFormValues);
      }, 300);
      return () => clearTimeout(timeout);
    }
  }, [allValues, debouncedOnChange, onChange]);

  const isPurchase = transactionType === 'purchase';
  const isRefi = transactionType === 'refinance' || transactionType === 'cashOutRefi';
  const rate = useWatch({ control: form.control, name: 'rate' });
  const apr = useWatch({ control: form.control, name: 'apr' });

  return (
    <Card className="flex-1">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between">
          <CardTitle>{defaultValues.name}</CardTitle>
          {badges && badges.length > 0 && (
            <div className="flex gap-2">
              {badges.map((badge, index) => (
                <Badge key={index} variant={badge.variant || 'default'}>
                  {badge.label}
                </Badge>
              ))}
            </div>
          )}
        </div>
        <div className="mt-2 flex items-baseline gap-4">
          <span className="text-2xl font-bold">{rate?.toFixed(3)}%</span>
          <span className="text-muted-foreground text-sm">
            APR: {apr?.toFixed(3)}%
          </span>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <Form {...form}>
          <form className="space-y-4">
            {/* Transaction Type */}
            <FormField
              control={form.control}
              name="transactionType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Transaction Type</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select transaction type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {transactionTypes.map((type) => (
                        <SelectItem key={type} value={type}>
                          {transactionTypeLabels[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Loan Program */}
            <FormField
              control={form.control}
              name="program"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loan Program</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select program" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {loanPrograms.map((program) => (
                        <SelectItem key={program} value={program}>
                          {loanProgramLabels[program]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Term and Fixed Rate */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="termYears"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Term (Years)</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(parseInt(v))}
                      defaultValue={String(field.value)}
                      disabled={readOnly}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select term" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {termOptions.map((term) => (
                          <SelectItem key={term} value={String(term)}>
                            {term} Years
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fixed"
                render={({ field }) => (
                  <FormItem className="flex flex-col justify-end">
                    <FormLabel>Fixed Rate</FormLabel>
                    <FormControl>
                      <div className="flex h-9 items-center gap-2">
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={readOnly}
                        />
                        <span className="text-sm">
                          {field.value ? 'Fixed' : 'Adjustable'}
                        </span>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Rate and APR */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="rate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rate (%)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.001"
                        {...field}
                        disabled={readOnly}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="apr"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>APR (%)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.001"
                        {...field}
                        disabled={readOnly}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Sales Price - Purchase only */}
            {isPurchase && (
              <FormField
                control={form.control}
                name="salesPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sales Price</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="1000"
                        placeholder="0"
                        {...field}
                        value={field.value ?? ''}
                        disabled={readOnly}
                        onChange={(e) =>
                          field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Down Payment - Purchase only */}
            {isPurchase && (
              <FormField
                control={form.control}
                name="downPayment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Down Payment</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="1000"
                        placeholder="0"
                        {...field}
                        value={field.value ?? ''}
                        disabled={readOnly}
                        onChange={(e) =>
                          field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Loan Amount with Override */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="loanAmount" className="text-sm font-medium">
                  Loan Amount
                </label>
                <FormField
                  control={form.control}
                  name="overrideLoanAmount"
                  render={({ field }) => (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={readOnly}
                        size="sm"
                      />
                      <span className="text-muted-foreground text-xs">Override</span>
                    </div>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="loanAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        id="loanAmount"
                        type="number"
                        step="1000"
                        {...field}
                        disabled={readOnly || (!overrideLoanAmount && isPurchase)}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Points */}
            <FormField
              control={form.control}
              name="pointsPct"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Discount Points (%)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.125"
                      placeholder="0"
                      {...field}
                      value={field.value ?? ''}
                      disabled={readOnly}
                      onChange={(e) =>
                        field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Buydown */}
            <FormField
              control={form.control}
              name="buydown"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Buydown</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select buydown" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {buydownOptions.map((option) => (
                        <SelectItem key={option} value={option}>
                          {buydownLabels[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* HOA Monthly */}
            <FormField
              control={form.control}
              name="hoaMonthly"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>HOA (Monthly)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="10"
                      placeholder="0"
                      {...field}
                      value={field.value ?? ''}
                      disabled={readOnly}
                      onChange={(e) =>
                        field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Debt Payoff - Refi only */}
            {isRefi && (
              <FormField
                control={form.control}
                name="debtPayoff"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Debt Payoff</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="1000"
                        placeholder="0"
                        {...field}
                        value={field.value ?? ''}
                        disabled={readOnly}
                        onChange={(e) =>
                          field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Seller Concessions - Purchase only */}
            {isPurchase && (
              <FormField
                control={form.control}
                name="sellerConcessionsRequested"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Seller Concessions</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="500"
                        placeholder="0"
                        {...field}
                        value={field.value ?? ''}
                        disabled={readOnly}
                        onChange={(e) =>
                          field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
