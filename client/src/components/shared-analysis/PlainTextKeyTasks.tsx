// Plain Text Key Tasks Component - Accordion Implementation
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

interface TaskSection {
  id: string;
  title: string;
  content: string;
  defaultOpen?: boolean;
}

interface PlainTextKeyTasksProps {
  shareToken: string;
  meetingId?: number;
  onNext: () => void;
  onBack: () => void;
  [key: string]: any; // Accept any other props to avoid type errors
}

export function PlainTextKeyTasks({
  shareToken,
  meetingId,
  onNext,
  onBack,
}: PlainTextKeyTasksProps) {
  const [sections, setSections] = useState<TaskSection[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasData, setHasData] = useState(false);

  // Load data on mount
  useEffect(() => {
    loadKeyTasksData();
  }, [shareToken]);

  const loadKeyTasksData = async () => {
    if (!shareToken) return;
    
    try {
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/5/data`);
      if (response.ok) {
        const data = await response.json();
        const taskSections = buildSections(data);
        if (taskSections.length > 0) {
          setSections(taskSections);
          setHasData(true);
        }
      }
    } catch (error) {
      console.error('Failed to load key tasks:', error);
    }
  };

  const buildSections = (data: any): TaskSection[] => {
    const sections: TaskSection[] = [];
    
    // Look for key tasks data in various possible locations
    const tasksData = data?.stepData?.keyTasks || 
                      data?.keyTasks ||
                      data?.coreOutcomes ||
                      data?.tasks ||
                      [];
    
    // Check if we have core outcomes (grouped tasks)
    if (data?.stepData?.coreOutcomes || data?.coreOutcomes) {
      const coreOutcomes = data?.stepData?.coreOutcomes || data?.coreOutcomes;
      
      // Process each outcome category
      Object.entries(coreOutcomes).forEach(([category, outcome]: [string, any]) => {
        if (outcome && outcome.tasks && outcome.tasks.length > 0) {
          let content = '';
          
          // Add success explanation if available
          if (outcome.successExplanation) {
            content += `Success Criteria: ${outcome.successExplanation}\n\n`;
          }
          
          // Add tasks
          content += 'Tasks:\n';
          outcome.tasks.forEach((task: string, i: number) => {
            content += `${i + 1}. ${task}\n`;
          });
          
          sections.push({
            id: category.toLowerCase().replace(/[^a-z0-9]/g, '-'),
            title: category.toUpperCase(),
            content: content.trim(),
            defaultOpen: sections.length === 0 // First section open by default
          });
        }
      });
    }
    
    // Fallback to simple task list if no core outcomes structure
    if (sections.length === 0 && Array.isArray(tasksData) && tasksData.length > 0) {
      let content = '';
      tasksData.forEach((task: any, i: number) => {
        if (typeof task === 'string') {
          content += `${i + 1}. ${task}\n`;
        } else if (task.title || task.description) {
          content += `${i + 1}. ${task.title || task.description}\n`;
          if (task.details) {
            content += `   Details: ${task.details}\n`;
          }
        }
      });
      
      if (content) {
        sections.push({
          id: 'key-tasks',
          title: 'KEY TASKS & RESPONSIBILITIES',
          content: content.trim(),
          defaultOpen: true
        });
      }
    }
    
    return sections;
  };

  const handleGenerateKeyTasks = async () => {
    if (!shareToken || !meetingId) {
      alert('Missing required information to generate key tasks');
      return;
    }
    
    setIsGenerating(true);
    
    try {
      // First get all the previous step data
      const stepsData: any = {};
      
      // Fetch data from steps 1-4
      for (let step = 1; step <= 4; step++) {
        const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/${step}/data`);
        if (response.ok) {
          const data = await response.json();
          stepsData[`step${step}Data`] = data.stepData || data;
        }
      }
      
      // Now generate key tasks based on all previous data
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingId,
          ...stepsData
        })
      });
      
      if (response.ok) {
        // Reload the data after generation
        await loadKeyTasksData();
      } else {
        const error = await response.json();
        console.error('Failed to generate key tasks:', error);
        alert('Failed to generate key tasks. Please try again.');
      }
    } catch (error) {
      console.error('Error generating key tasks:', error);
      alert('An error occurred while generating key tasks.');
    } finally {
      setIsGenerating(false);
    }
  };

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
            onClick={handleGenerateKeyTasks}
            disabled={isGenerating}
            className="min-w-[200px]"
            data-testid="button-generate-key-tasks"
          >
            {isGenerating ? 'Generating...' : 'Generate Key Tasks'}
          </Button>
        </div>
      ) : (
        <div className="bg-gray-50 border border-gray-200 rounded-lg">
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
                <AccordionTrigger className="px-6 py-4 hover:bg-gray-100 transition-colors">
                  <span className="text-left font-mono text-sm uppercase tracking-wider text-gray-700">
                    {section.title}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="px-6 py-4 bg-white">
                  <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-gray-800">
                    {section.content}
                  </pre>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          
          {/* Regenerate Button */}
          <div className="p-4 border-t border-gray-200 text-center">
            <Button 
              onClick={handleGenerateKeyTasks}
              disabled={isGenerating}
              variant="outline"
              size="sm"
              data-testid="button-regenerate-key-tasks"
            >
              {isGenerating ? 'Regenerating...' : 'Regenerate Key Tasks'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}