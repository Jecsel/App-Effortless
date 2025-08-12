// Step Validation Indicator - Shows users what they need to complete
import { CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface StepValidationIndicatorProps {
  currentStep: number;
  isStepComplete: boolean;
  missingFields?: string[];
  onComplete?: () => void;
  canProceed?: boolean;
}

export function StepValidationIndicator({ 
  currentStep, 
  isStepComplete, 
  missingFields = [], 
  onComplete,
  canProceed = true 
}: StepValidationIndicatorProps) {
  
  // Don't show validation for the final review step
  if (currentStep === 6) return null;

  const stepNames = {
    1: 'Personal Profile',
    2: 'Business Information',
    3: 'Operational Insights', 
    4: 'Core Role Objectives',
    5: 'Key Tasks & Responsibilities'
  };

  const stepName = stepNames[currentStep as keyof typeof stepNames];

  // Step is complete
  if (isStepComplete) {
    return (
      <Alert className="border-green-200 bg-green-50 text-green-800">
        <CheckCircle className="h-4 w-4 text-green-600" />
        <AlertDescription className="flex items-center justify-between">
          <span>✓ {stepName} completed</span>
          {canProceed && (
            <span className="text-sm text-green-600">Ready to continue</span>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  // Step needs completion
  const getStepGuidance = (step: number, missing: string[]) => {
    switch (step) {
      case 1:
        return "Please fill in your name, email, and phone number to continue.";
      case 2:
        return "Please select your industry type to move to the next step.";
      case 3:
        return "Please add at least one current challenge you're facing.";
      case 4:
        return "Please add at least one core objective for your role.";
      case 5:
        return "Please add at least one key task for your role.";
      default:
        return "Please complete all required fields to continue.";
    }
  };

  return (
    <Alert className="border-amber-200 bg-amber-50 text-amber-800">
      <Clock className="h-4 w-4 text-amber-600" />
      <AlertDescription className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="font-medium">Complete {stepName} to continue</div>
          <div className="text-sm text-amber-700">
            {getStepGuidance(currentStep, missingFields)}
          </div>
        </div>
        {onComplete && (
          <Button 
            variant="outline" 
            size="sm"
            onClick={onComplete}
            className="ml-4 border-amber-300 text-amber-700 hover:bg-amber-100"
          >
            Complete Step
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}