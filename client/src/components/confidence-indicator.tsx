import { Badge } from '@/components/ui/badge';
import { CheckCircle, Brain, Sparkles, AlertTriangle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AI_FIELD_CLASSES } from '@/utils/aiFieldUtils';

interface ConfidenceIndicatorProps {
  confidence: number;
  source: string;
  evidence?: string;
}

export function ConfidenceIndicator({ confidence, source, evidence }: ConfidenceIndicatorProps) {
  const getConfidenceConfig = (confidence: number) => {
    if (confidence >= 80) {
      return {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: CheckCircle,
        label: 'High'
      };
    } else if (confidence >= 60) {
      return {
        color: 'bg-blue-100 text-blue-800 border-blue-300',
        icon: Brain,
        label: 'Medium'
      };
    } else if (confidence >= 40) {
      return {
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        icon: Sparkles,
        label: 'Low'
      };
    } else {
      return {
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: AlertTriangle,
        label: 'Very Low'
      };
    }
  };

  const config = getConfidenceConfig(confidence);
  const Icon = config.icon;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <Badge 
            variant="outline" 
            className={`${config.color} text-xs flex items-center gap-1 px-2 py-1`}
          >
            <Icon className="w-3 h-3" />
            {config.label} ({confidence}%)
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-xs">
          <div className="space-y-1">
            <p className="font-medium">AI Confidence: {confidence}%</p>
            <p className="text-sm text-gray-600">Source: {source}</p>
            {evidence && (
              <p className="text-sm text-gray-600 italic">"{evidence}"</p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}