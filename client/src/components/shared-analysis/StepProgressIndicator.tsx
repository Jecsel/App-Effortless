// Step progress indicator for 6-step shared analysis workflow
import { CheckCircle, Circle, Clock } from 'lucide-react';
import { WorkflowState, StepProgress } from '../../../../shared/types/sharedAnalysisWorkflow';

interface StepProgressIndicatorProps {
  workflowState: WorkflowState;
  onStepClick?: (stepNumber: number) => void;
}

const STEP_LABELS = [
  'Personal Profile',
  'Business Profile', 
  'Operational Insights',
  'End' // Step 6 is now displayed as Step 4
  // Steps 4 and 5 (Core Objectives, Key Tasks) have been removed
];

export function StepProgressIndicator({ workflowState, onStepClick }: StepProgressIndicatorProps) {
  const { currentStep, progress } = workflowState;
  
  // Map actual step numbers to display indices (skip Steps 4 and 5)
  const getDisplayStepNumber = (actualStep: number): number => {
    if (actualStep <= 3) return actualStep;
    if (actualStep === 6) return 4; // Step 6 displays as Step 4
    return actualStep; // Fallback
  };
  
  // Map display indices back to actual step numbers
  const getActualStepNumber = (displayStep: number): number => {
    if (displayStep <= 3) return displayStep;
    if (displayStep === 4) return 6; // Display Step 4 is actually Step 6
    return displayStep; // Fallback
  };

  const getStepIcon = (step: StepProgress, isActive: boolean) => {
    if (step.isComplete) {
      return <CheckCircle className="w-6 h-6 text-green-600" />;
    }
    if (isActive) {
      return <Clock className="w-6 h-6 text-blue-600" />;
    }
    return <Circle className="w-6 h-6 text-gray-300" />;
  };

  const getStepStatus = (step: StepProgress, isActive: boolean) => {
    if (step.isComplete) return 'complete';
    if (isActive) return 'active';
    return 'pending';
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-6">
      {/* Mobile Progress Bar */}
      <div className="block sm:hidden mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-600">
            Step {getDisplayStepNumber(currentStep)} of 4
          </span>
          <span className="text-sm text-gray-500">
            {Math.round((getDisplayStepNumber(currentStep) / 4) * 100)}% Complete
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(getDisplayStepNumber(currentStep) / 4) * 100}%` }}
          />
        </div>
        <div className="text-sm font-medium text-gray-900 mt-2">
          {STEP_LABELS[getDisplayStepNumber(currentStep) - 1]}
        </div>
      </div>

      {/* Desktop Step Indicator */}
      <div className="hidden sm:block">
        {/* Step Counter Header */}
        <div className="text-center mb-4">
          <span className="text-lg font-medium text-gray-700">
            Step {getDisplayStepNumber(currentStep)} of 4
          </span>
        </div>
        <div className="flex items-center justify-between">
          {progress.filter(step => step.stepNumber <= 3 || step.stepNumber === 6).map((step, index, filteredProgress) => {
            const stepNumber = step.stepNumber;
            const isActive = stepNumber === currentStep;
            // Always allow navigation to current step and backwards
            // Also allow forward to completed steps or immediate next step
            const isClickable = onStepClick && (
              stepNumber <= currentStep ||  // Always allow backward navigation
              step.isComplete ||           // Allow navigation to completed steps
              stepNumber === currentStep + 1  // Allow navigation to next step
            );
            const status = getStepStatus(step, isActive);

            return (
              <div key={stepNumber} className="flex items-center">
                {/* Step Circle */}
                <div className="flex flex-col items-center">
                  <button
                    onClick={isClickable ? () => onStepClick(stepNumber) : undefined}
                    disabled={!isClickable}
                    className={`
                      relative flex items-center justify-center w-12 h-12 rounded-full border-2 transition-all
                      ${status === 'complete' 
                        ? 'bg-green-50 border-green-600 text-green-600' 
                        : status === 'active'
                        ? 'bg-blue-50 border-blue-600 text-blue-600'
                        : 'bg-gray-50 border-gray-300 text-gray-400'
                      }
                      ${isClickable ? 'cursor-pointer hover:scale-105' : 'cursor-default'}
                    `}
                  >
                    {getStepIcon(step, isActive)}
                    
                    {/* Step Number */}
                    <span className="absolute text-xs font-semibold">
                      {status === 'complete' ? '' : getDisplayStepNumber(stepNumber)}
                    </span>
                  </button>

                  {/* Step Label */}
                  <div className="mt-2 text-center">
                    <div className={`text-sm font-medium ${
                      status === 'active' ? 'text-blue-600' : 
                      status === 'complete' ? 'text-green-600' : 'text-gray-500'
                    }`}>
                      {STEP_LABELS[getDisplayStepNumber(stepNumber) - 1]}
                    </div>
                    
                    {/* Field Progress - Removed per user request */}
                  </div>
                </div>

                {/* Connector Line */}
                {index < filteredProgress.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-4 ${
                    step.isComplete ? 'bg-green-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Progress Summary */}
        <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
          <div className="text-sm text-gray-600">
            {progress.filter(s => (s.stepNumber <= 3 || s.stepNumber === 6) && s.isComplete).length} of 4 steps completed
          </div>
          
          {workflowState.lastSavedAt && (
            <div className="text-sm text-gray-500">
              Last saved: {new Date(workflowState.lastSavedAt).toLocaleTimeString()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}