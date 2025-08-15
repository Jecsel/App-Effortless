import { CheckCircle, Clock, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export type AnalysisStatus = 'idle' | 'triggered' | 'analyzing' | 'complete' | 'pre-fetching' | 'ready';

interface AnalysisStatusIndicatorProps {
  nextStepNumber: number;
  status: AnalysisStatus;
  className?: string;
}

export function AnalysisStatusIndicator({ 
  nextStepNumber, 
  status, 
  className = '' 
}: AnalysisStatusIndicatorProps) {
  if (status === 'idle') {
    return null;
  }

  const getStatusContent = () => {
    const stepNames = {
      2: 'Business Overview',
      3: 'Operational Insights', 
      4: 'Role Objectives'
    };

    const stepName = stepNames[nextStepNumber as keyof typeof stepNames] || `Step ${nextStepNumber}`;

    switch (status) {
      case 'triggered':
        return {
          icon: <Clock className="h-4 w-4 text-blue-500" />,
          message: `${stepName} analysis triggered - will run in background`,
          bgColor: 'bg-blue-50 border-blue-200',
          textColor: 'text-blue-800'
        };
      
      case 'analyzing':
        return {
          icon: <Loader2 className="h-4 w-4 text-orange-500 animate-spin" />,
          message: `${stepName} analysis in progress...`,
          bgColor: 'bg-orange-50 border-orange-200',
          textColor: 'text-orange-800'
        };
      
      case 'complete':
        return {
          icon: <CheckCircle className="h-4 w-4 text-green-500" />,
          message: `${stepName} analysis complete - ready to view`,
          bgColor: 'bg-green-50 border-green-200',
          textColor: 'text-green-800'
        };
      
      default:
        return null;
    }
  };

  const content = getStatusContent();
  if (!content) return null;

  return (
    <div className={`mt-6 ${className}`}>
      <Alert className={`${content.bgColor} ${content.textColor} border`}>
        <div className="flex items-center gap-2">
          {content.icon}
          <AlertDescription className="text-sm font-medium">
            {content.message}
          </AlertDescription>
        </div>
      </Alert>
    </div>
  );
}