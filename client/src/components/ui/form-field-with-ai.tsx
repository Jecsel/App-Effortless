import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { useAIFieldStyling } from '@/hooks/useAIFieldStyling';
import { ReactNode, cloneElement, isValidElement } from 'react';
import { Control, FieldPath, FieldValues } from 'react-hook-form';

interface FormFieldWithAIProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>
> {
  control: Control<TFieldValues>;
  name: TName;
  label: string;
  children: ReactNode;
  aiData?: {
    hasAnalysis?: boolean;
    confidence?: number;
    evidence?: any[];
    summary?: string;
    sourceQuotes?: any[];
  };
  analysisType?: 'passion' | 'personality' | 'sales' | 'business' | 'techComfort' | 'freeTime' | 'currentReading' | 'businessCore' | 'operational' | 'roleObjectives';
  required?: boolean;
  className?: string;
}

export function FormFieldWithAI<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>
>({
  control,
  name,
  label,
  children,
  aiData = {},
  analysisType = 'sales',
  required = false,
  className = ''
}: FormFieldWithAIProps<TFieldValues, TName>) {
  const { fieldProps, containerClasses, labelClasses, inputStyling, isLowConfidencePreFilled } = useAIFieldStyling(aiData, { analysisType });

  // Apply styling to children if it's a low-confidence pre-filled field
  const styledChildren = isLowConfidencePreFilled && isValidElement(children)
    ? cloneElement(children as React.ReactElement, {
        className: `${(children as React.ReactElement).props.className || ''} ${inputStyling}`.trim()
      })
    : children;

  return (
    <FormField
      control={control}
      name={name}
      render={() => (
        <FormItem className={className}>
          <div className={containerClasses}>
            <FormLabel className={labelClasses}>
              {label}
              {required && <span className="text-red-500 ml-1">*</span>}
            </FormLabel>
            <AIFieldIndicator {...fieldProps} />
          </div>
          <FormControl>
            {styledChildren}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

// Export a simplified version for quick usage
export function createAIField<T extends FieldValues = FieldValues>(
  analysisType: 'passion' | 'personality' | 'sales' | 'business' | 'techComfort' | 'freeTime' | 'currentReading' | 'businessCore' | 'operational' | 'roleObjectives'
) {
  return function AIFormField<TName extends FieldPath<T> = FieldPath<T>>(
    props: Omit<FormFieldWithAIProps<T, TName>, 'analysisType'>
  ) {
    return <FormFieldWithAI {...props} analysisType={analysisType} />;
  };
}

// Pre-made components for different analysis types
export const SalesAnalysisField = createAIField('sales');
export const BusinessAnalysisField = createAIField('business');
export const PersonalityAnalysisField = createAIField('personality');
export const PassionAnalysisField = createAIField('passion');
export const BusinessCoreAnalysisField = createAIField('businessCore');
export const OperationalAnalysisField = createAIField('operational');
export const RoleObjectivesAnalysisField = createAIField('roleObjectives');