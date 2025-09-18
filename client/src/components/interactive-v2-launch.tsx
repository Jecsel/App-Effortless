/**
 * Interactive V2 Launch Component
 * 
 * Dashboard component that provides clear entry point for V2 interactive analysis.
 * Includes explanatory content about V2 features and smooth navigation integration.
 */

import { useState, useCallback, useRef } from 'react';
import { useLocation } from 'wouter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, ArrowRight, Sparkles, Target, Users, TrendingUp, Info, Zap } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { useCreateWorkflowV2 } from '@/features/interactive-v2/api';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface InteractiveV2LaunchProps {
  className?: string;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function InteractiveV2Launch({ className = "" }: InteractiveV2LaunchProps) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isLaunching, setIsLaunching] = useState(false);
  const executionRef = useRef<boolean>(false);
  
  const createWorkflowMutation = useCreateWorkflowV2();

  const handleLaunchV2 = useCallback(async () => {
    console.log('[V2Launch] Button clicked! Starting handler...');
    
    // Robust idempotency check to prevent React StrictMode double-execution
    if (executionRef.current) {
      console.log('[V2Launch] Preventing duplicate execution');
      return;
    }
    
    console.log('[V2Launch] User check:', { userId: user?.id, username: user?.username });
    
    // Authentication check
    if (!user?.id) {
      console.log('[V2Launch] Authentication failed - no user ID');
      toast({
        title: 'Authentication Required',
        description: 'Please log in to start your interactive analysis.',
        variant: 'destructive',
      });
      return;
    }

    // State checks
    if (isLaunching || createWorkflowMutation.isPending) {
      console.log('[V2Launch] Already in progress', { isLaunching, isPending: createWorkflowMutation.isPending });
      return;
    }

    // Mark execution as started
    executionRef.current = true;
    console.log('[V2Launch] Execution marked as started');
    
    try {
      setIsLaunching(true);
      console.log('[V2Launch] Creating V2 workflow for user:', user.id);
      
      // Create new V2 workflow
      const result = await createWorkflowMutation.mutateAsync({
        userId: user.id,
        initialData: {
          step1: {
            fullName: user.username || '',
            email: user.username || '',
            mobile: '',
            birthday: '',
            passions: [],
            personality: [],
            techComfortLevel: 'basic',
            freeTimeActivities: [],
            currentReading: ''
          }
        }
      });

      console.log('[V2Launch] Workflow created successfully:', result.workflowId);

      toast({
        title: 'Analysis Started!',
        description: 'Your Interactive V2 business analysis has been initialized.',
      });

      // Navigate to V2 workflow
      navigate(`/interactive-v2/${result.workflowId}/step/1`);
      
    } catch (error) {
      console.error('[V2Launch] Failed to launch V2 workflow:', error);
      toast({
        title: 'Launch Failed',
        description: 'Failed to start your analysis. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLaunching(false);
      // Reset execution flag after a short delay
      setTimeout(() => {
        executionRef.current = false;
      }, 1000);
    }
  }, [user?.id, user?.username, isLaunching]);

  return (
    <section className={`${className}`} data-testid="interactive-v2-launch">
      <Card className="relative overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
        {/* Background Pattern */}
        <div className="absolute top-0 right-0 w-32 h-32 opacity-10">
          <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl"></div>
        </div>
        
        <CardHeader className="relative pb-4">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <CardTitle className="text-2xl font-bold text-gray-900">
                  Interactive Analysis V2
                </CardTitle>
                <Badge variant="default" className="bg-primary text-white">
                  <Sparkles className="w-3 h-3 mr-1" />
                  Enhanced
                </Badge>
              </div>
              <CardDescription className="text-base text-gray-600 max-w-2xl">
                Experience our advanced business analysis workflow designed to provide deeper insights 
                into your operations, goals, and growth opportunities.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="relative space-y-6">
          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/50">
              <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                <Target className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h4 className="font-medium text-gray-900 text-sm">Personal Profile</h4>
                <p className="text-xs text-gray-600">Deep dive into your background and preferences</p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/50">
              <div className="flex-shrink-0 w-8 h-8 bg-success/10 rounded-lg flex items-center justify-center">
                <Users className="w-4 h-4 text-success" />
              </div>
              <div>
                <h4 className="font-medium text-gray-900 text-sm">Business Core</h4>
                <p className="text-xs text-gray-600">Analyze your business model and values</p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/50">
              <div className="flex-shrink-0 w-8 h-8 bg-warning/10 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-warning" />
              </div>
              <div>
                <h4 className="font-medium text-gray-900 text-sm">Operational Insights</h4>
                <p className="text-xs text-gray-600">Identify optimization opportunities</p>
              </div>
            </div>
          </div>

          {/* What's New Alert */}
          <Alert className="border-info/20 bg-info/5">
            <Info className="h-4 w-4 text-info" />
            <AlertDescription className="text-sm">
              <span className="font-medium">What's new in V2:</span> Enhanced data collection, 
              smarter recommendations, improved user experience, and comprehensive business insights 
              tailored to your industry and goals.
            </AlertDescription>
          </Alert>

          {/* Action Area */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-200">
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <Zap className="w-4 h-4" />
              <span>Typically takes 10-15 minutes to complete</span>
            </div>
            
            <Button
              onClick={handleLaunchV2}
              disabled={isLaunching || createWorkflowMutation.isPending}
              size="lg"
              className="min-w-[180px]"
              data-testid="button-launch-v2"
            >
              {isLaunching || createWorkflowMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Starting Analysis...
                </>
              ) : (
                <>
                  Start Analysis
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>

          {/* Progress Hint */}
          <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
            <strong>Your progress is automatically saved</strong> - you can return anytime to complete 
            your analysis. All data is securely stored and will be integrated with your dashboard analytics.
          </div>
        </CardContent>
      </Card>
    </section>
  );
}