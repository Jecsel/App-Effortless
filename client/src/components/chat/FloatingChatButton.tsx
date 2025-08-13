import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, Sparkles } from 'lucide-react';
import { ObjectivesChatModal } from '@/components/chat/ObjectivesChatModal';
import { cn } from '@/lib/utils';

interface FloatingChatButtonProps {
  shareToken: string;
  currentObjectives: any[];
  workflowContext?: {
    personalProfile?: any;
    businessCore?: any; 
    operationalInsights?: any;
    transcript?: string;
  };
  onObjectiveUpdate?: (objectives: any[]) => void;
  className?: string;
}

export function FloatingChatButton({
  shareToken,
  currentObjectives,
  workflowContext,
  onObjectiveUpdate,
  className
}: FloatingChatButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const hasContext = !!(workflowContext?.personalProfile || 
                       workflowContext?.businessCore || 
                       workflowContext?.operationalInsights || 
                       workflowContext?.transcript);

  return (
    <>
      {/* Floating Action Button */}
      <Button
        onClick={() => setIsModalOpen(true)}
        className={cn(
          "fixed bottom-6 right-6 z-50 h-14 w-14 md:h-16 md:w-16 rounded-full shadow-2xl",
          "bg-gradient-to-br from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700",
          "transform transition-all duration-300 hover:scale-110 active:scale-95",
          "border-2 border-white/20",
          className
        )}
        size="lg"
      >
        <div className="relative">
          <MessageSquare className="w-6 h-6 md:w-7 md:h-7 text-white" />
          
          {/* AI Indicator Badge */}
          {hasContext && (
            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full p-1">
              <Sparkles className="w-3 h-3 text-white" />
            </div>
          )}
          
          {/* Notification Dot for New Features */}
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse" />
        </div>
      </Button>

      {/* Tooltip on Hover (Desktop) */}
      <div className={cn(
        "fixed bottom-6 right-24 z-40 hidden md:block",
        "bg-gray-900 text-white px-3 py-2 rounded-lg text-sm font-medium",
        "opacity-0 pointer-events-none transition-opacity duration-300",
        "hover:opacity-100"
      )}>
        AI Objectives Coach
        {hasContext && (
          <Badge variant="secondary" className="ml-2 text-xs bg-green-100 text-green-800">
            Context Ready
          </Badge>
        )}
      </div>

      {/* Chat Modal */}
      <ObjectivesChatModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        shareToken={shareToken}
        currentObjectives={currentObjectives}
        workflowContext={workflowContext}
        onObjectiveUpdate={onObjectiveUpdate}
      />
    </>
  );
}