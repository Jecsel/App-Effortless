// Plain Text Key Tasks Component - Accordion Implementation
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { useKeyTasks } from '@/hooks/useKeyTasks';
import { SectionRefinementDialog } from './SectionRefinementDialog';
import { TasksComparisonDialog } from './TasksComparisonDialog';

interface PlainTextKeyTasksProps {
  shareToken: string;
  meetingId?: number;
  onNext: () => void;
  onBack: () => void;
}

export function PlainTextKeyTasks({
  shareToken,
  meetingId,
  onNext,
  onBack,
}: PlainTextKeyTasksProps) {
  // Use the custom hook for all data management
  const { 
    sections, 
    isGenerating, 
    hasData, 
    generateKeyTasks,
    updateSection,
    pendingTasks,
    acceptPendingTasks,
    rejectPendingTasks
  } = useKeyTasks(shareToken);

  // Refinement state management
  const [refiningSection, setRefiningSection] = useState<string | null>(null);

  // Determine which sections should be open by default
  const getDefaultValue = () => {
    const defaultOpen = sections
      .filter(s => s.defaultOpen)
      .map(s => s.id);
    return defaultOpen.length > 0 ? defaultOpen : [sections[0]?.id].filter(Boolean);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-6 py-8">
      {/* Main content area */}
      {!hasData ? (
        <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
          <h3 className="text-lg font-semibold mb-3">
            No Key Tasks Generated Yet
          </h3>
          <p className="text-gray-600 mb-6">
            Click the button below to generate key tasks based on your objectives
          </p>
          <Button 
            onClick={generateKeyTasks}
            disabled={isGenerating}
            className="min-w-[200px]"
            data-testid="button-generate-key-tasks"
          >
            {isGenerating ? 'Generating...' : 'Generate Key Tasks'}
          </Button>
        </div>
      ) : (
        <div className="bg-gray-50 border border-gray-200 rounded-lg">
          {/* Regenerate Button */}
          <div className="p-4 border-b border-gray-200 text-center">
            <Button 
              onClick={generateKeyTasks}
              disabled={isGenerating}
              variant="outline"
              size="sm"
              data-testid="button-regenerate-key-tasks"
            >
              {isGenerating ? 'Regenerating...' : 'Regenerate Key Tasks'}
            </Button>
          </div>
          
          <Accordion 
            type="multiple" 
            defaultValue={getDefaultValue()}
            className="w-full"
          >
            {sections.map((section) => (
              <AccordionItem 
                key={section.id} 
                value={section.id}
                className="border-b border-gray-200 last:border-0"
              >
                <AccordionTrigger className="px-6 py-4 hover:bg-gray-100 transition-colors group">
                  <div className="flex items-center justify-between w-full mr-2">
                    <span className="text-left font-mono text-sm uppercase tracking-wider text-gray-700">
                      {section.title}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 transition-opacity ml-4"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRefiningSection(section.id);
                      }}
                      data-testid={`button-refine-${section.id}`}
                    >
                      Refine
                    </Button>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-6 py-4 bg-white">
                  <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-gray-800">
                    {section.content}
                  </pre>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}

      {/* Section Refinement Dialog */}
      {refiningSection && (
        <SectionRefinementDialog
          open={!!refiningSection}
          onClose={() => setRefiningSection(null)}
          section={sections.find(s => s.id === refiningSection) || null}
          shareToken={shareToken}
          onRefinementComplete={updateSection}
        />
      )}
      
      {/* Tasks Comparison Dialog */}
      {pendingTasks && (
        <TasksComparisonDialog
          open={!!pendingTasks}
          onClose={rejectPendingTasks}
          currentTasks={sections}
          newTasks={pendingTasks}
          onKeepCurrent={rejectPendingTasks}
          onUseNew={acceptPendingTasks}
        />
      )}
    </div>
  );
}