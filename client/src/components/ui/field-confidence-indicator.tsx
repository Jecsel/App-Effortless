import { cn } from '@/lib/utils';
import { Shield, Sparkles, Database, User, AlertCircle } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

export interface FieldConfidenceIndicatorProps {
  confidence?: number;
  source?: string;
  dataSource?: 'ai_analysis' | 'user_input' | 'ghl_crm' | 'manual' | 'inferred';
  evidence?: Array<{ text: string; source?: string; timestamp?: string }>;
  className?: string;
  showTooltip?: boolean;
  compact?: boolean;
}

export function FieldConfidenceIndicator({
  confidence,
  source,
  dataSource,
  evidence = [],
  className,
  showTooltip = true,
  compact = false,
}: FieldConfidenceIndicatorProps) {
  if (confidence === undefined && !dataSource) {
    return null;
  }

  // Determine icon based on data source
  const getIcon = () => {
    switch (dataSource) {
      case 'ai_analysis':
        return <Sparkles className="h-3 w-3" />;
      case 'ghl_crm':
        return <Database className="h-3 w-3" />;
      case 'user_input':
      case 'manual':
        return <User className="h-3 w-3" />;
      default:
        if (confidence !== undefined) {
          return <Shield className="h-3 w-3" />;
        }
        return <AlertCircle className="h-3 w-3" />;
    }
  };

  // Determine confidence level
  const getConfidenceLevel = (): 'high' | 'medium' | 'low' | 'none' => {
    if (confidence === undefined) return 'none';
    if (confidence >= 80) return 'high';
    if (confidence >= 60) return 'medium';
    return 'low';
  };

  // Get badge variant based on confidence level
  const getBadgeVariant = (): 'default' | 'secondary' | 'outline' | 'destructive' => {
    const level = getConfidenceLevel();
    switch (level) {
      case 'high':
        return 'default';
      case 'medium':
        return 'secondary';
      case 'low':
        return 'outline';
      default:
        return 'outline';
    }
  };

  // Get color classes based on confidence level
  const getColorClasses = () => {
    const level = getConfidenceLevel();
    switch (level) {
      case 'high':
        return 'text-green-600 bg-green-50 border-green-200 hover:bg-green-100';
      case 'medium':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200 hover:bg-yellow-100';
      case 'low':
        return 'text-red-600 bg-red-50 border-red-200 hover:bg-red-100';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200 hover:bg-gray-100';
    }
  };

  // Format confidence percentage
  const formatConfidence = () => {
    if (confidence === undefined) return '';
    return `${Math.round(confidence)}%`;
  };

  // Get source label
  const getSourceLabel = () => {
    if (dataSource === 'ghl_crm') return 'GoHighLevel';
    if (dataSource === 'ai_analysis') return 'AI Analysis';
    if (dataSource === 'user_input' || dataSource === 'manual') return 'Manual Entry';
    if (source) return source;
    return 'Unknown Source';
  };

  // Build tooltip content
  const getTooltipContent = () => {
    const parts = [];
    
    if (dataSource || source) {
      parts.push(`Source: ${getSourceLabel()}`);
    }
    
    if (confidence !== undefined) {
      parts.push(`Confidence: ${formatConfidence()}`);
    }
    
    if (evidence.length > 0) {
      parts.push(`${evidence.length} supporting quote(s)`);
    }
    
    return parts.join(' • ');
  };

  const indicator = (
    <Badge
      variant={getBadgeVariant()}
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium transition-colors',
        getColorClasses(),
        compact && 'px-1.5 py-0',
        className
      )}
    >
      {getIcon()}
      {!compact && confidence !== undefined && (
        <span>{formatConfidence()}</span>
      )}
      {!compact && dataSource === 'ghl_crm' && !confidence && (
        <span>CRM</span>
      )}
    </Badge>
  );

  if (!showTooltip) {
    return indicator;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {indicator}
        </TooltipTrigger>
        <TooltipContent>
          <div className="max-w-xs">
            <p className="font-medium">{getTooltipContent()}</p>
            {evidence.length > 0 && (
              <div className="mt-2 space-y-1">
                <p className="text-xs font-medium">Evidence:</p>
                {evidence.slice(0, 3).map((item, idx) => (
                  <p key={idx} className="text-xs text-muted-foreground">
                    "{item.text}"
                    {item.source && <span className="ml-1">- {item.source}</span>}
                  </p>
                ))}
                {evidence.length > 3 && (
                  <p className="text-xs text-muted-foreground">
                    +{evidence.length - 3} more...
                  </p>
                )}
              </div>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Simplified inline confidence badge for form labels
export function InlineConfidenceBadge({
  confidence,
  className,
}: {
  confidence?: number;
  className?: string;
}) {
  if (confidence === undefined) return null;

  const level = confidence >= 80 ? 'high' : confidence >= 60 ? 'medium' : 'low';
  const colorClass = {
    high: 'text-green-600 bg-green-50',
    medium: 'text-yellow-600 bg-yellow-50',
    low: 'text-red-600 bg-red-50',
  }[level];

  return (
    <span
      className={cn(
        'ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        colorClass,
        className
      )}
    >
      {Math.round(confidence)}%
    </span>
  );
}