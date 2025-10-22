import { useState, useEffect } from 'react';
import { CheckCircle, AlertTriangle, XCircle, RefreshCw, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface WebhookHealthData {
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
  details?: {
    croBot?: {
      isReachable: boolean;
      responseTime?: number;
      lastError?: string;
      recentFailures?: number;
    };
  };
  lastCheck?: string;
}

export function WebhookHealthIndicator({ className }: { className?: string }) {
  const [health, setHealth] = useState<WebhookHealthData>({ status: 'unknown' });
  const [isChecking, setIsChecking] = useState(false);

  const checkHealth = async () => {
    setIsChecking(true);
    try {
      const response = await fetch('/api/cro-webhook/health', {
        credentials: 'include',
      });
      const data = await response.json();
      
      if (response.ok) {
        setHealth(data);
      } else {
        setHealth({ status: 'unknown', details: { croBot: { isReachable: false, lastError: 'Failed to check health' } } });
      }
    } catch (error) {
      console.error('[WebhookHealth] Error checking health:', error);
      setHealth({ status: 'unknown', details: { croBot: { isReachable: false, lastError: 'Connection error' } } });
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    // Check health on mount
    checkHealth();
    
    // Check health every 5 minutes
    const interval = setInterval(checkHealth, 300000);
    
    return () => clearInterval(interval);
  }, []);

  const getStatusIcon = () => {
    switch (health.status) {
      case 'healthy':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'degraded':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />;
      case 'down':
        return <XCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Activity className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusText = () => {
    switch (health.status) {
      case 'healthy':
        return 'CRO Bot: Operational';
      case 'degraded':
        return 'CRO Bot: Degraded';
      case 'down':
        return 'CRO Bot: Down';
      default:
        return 'CRO Bot: Unknown';
    }
  };

  const getTooltipContent = () => {
    if (!health.details?.croBot) {
      return 'No health data available';
    }

    const { croBot } = health.details;
    const parts = [];

    if (croBot.isReachable) {
      parts.push(`✅ Service is reachable`);
      if (croBot.responseTime) {
        parts.push(`⏱️ Response time: ${croBot.responseTime}ms`);
      }
    } else {
      parts.push(`❌ Service is not reachable`);
      if (croBot.lastError) {
        parts.push(`⚠️ Error: ${croBot.lastError}`);
      }
    }

    if (croBot.recentFailures !== undefined && croBot.recentFailures > 0) {
      parts.push(`📊 Recent failures: ${croBot.recentFailures} in the last hour`);
    }

    if (health.lastCheck) {
      const checkTime = new Date(health.lastCheck).toLocaleTimeString();
      parts.push(`🕐 Last checked: ${checkTime}`);
    }

    return (
      <div className="space-y-1 text-xs">
        {parts.map((part, idx) => (
          <div key={idx}>{part}</div>
        ))}
      </div>
    );
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={`h-7 px-2 ${className}`}
            onClick={checkHealth}
            disabled={isChecking}
            data-testid="button-webhook-health"
          >
            {isChecking ? (
              <RefreshCw className="w-4 h-4 animate-spin mr-1" />
            ) : (
              getStatusIcon()
            )}
            <span className="text-xs ml-1">{getStatusText()}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          {getTooltipContent()}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}