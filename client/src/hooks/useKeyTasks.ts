// Custom hook for managing Key Tasks data and generation
import { useState, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';

// Type definitions for Key Tasks data structures
interface CoreOutcomeTask {
  successExplanation?: string;
  tasks: string[];
}

interface CoreOutcomes {
  [category: string]: CoreOutcomeTask;
}

interface StepData {
  stepData?: any;
  coreOutcomes?: CoreOutcomes;
  keyTasks?: any[];
  tasks?: any[];
}

export interface TaskSection {
  id: string;
  title: string;
  content: string;
  defaultOpen?: boolean;
}

interface UseKeyTasksResult {
  sections: TaskSection[];
  isGenerating: boolean;
  hasData: boolean;
  generateKeyTasks: () => Promise<void>;
  refreshData: () => Promise<void>;
}

// Utility function to parse core outcomes into sections
function parseCoreOutcomes(coreOutcomes: CoreOutcomes): TaskSection[] {
  const sections: TaskSection[] = [];
  
  Object.entries(coreOutcomes).forEach(([category, outcome]) => {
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
  
  return sections;
}

// Utility function to parse simple task lists
function parseSimpleTaskList(tasksData: any[]): TaskSection[] {
  if (!Array.isArray(tasksData) || tasksData.length === 0) {
    return [];
  }
  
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
    return [{
      id: 'key-tasks',
      title: 'KEY TASKS & RESPONSIBILITIES',
      content: content.trim(),
      defaultOpen: true
    }];
  }
  
  return [];
}

// Main function to build sections from various data formats
function buildSections(data: StepData): TaskSection[] {
  // Check if we have core outcomes structure
  const coreOutcomes = data?.stepData?.coreOutcomes || data?.coreOutcomes;
  if (coreOutcomes) {
    const sections = parseCoreOutcomes(coreOutcomes);
    if (sections.length > 0) {
      return sections;
    }
  }
  
  // Fallback to simple task list
  const tasksData = data?.stepData?.keyTasks || 
                    data?.keyTasks ||
                    data?.coreOutcomes ||
                    data?.tasks ||
                    [];
  
  return parseSimpleTaskList(tasksData);
}

// Custom hook implementation
export function useKeyTasks(shareToken: string): UseKeyTasksResult {
  const [sections, setSections] = useState<TaskSection[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasData, setHasData] = useState(false);
  const { toast } = useToast();
  
  // Load data on mount and when shareToken changes
  useEffect(() => {
    if (shareToken) {
      loadKeyTasksData();
    }
  }, [shareToken]);
  
  // Fetch existing key tasks data
  const loadKeyTasksData = async () => {
    if (!shareToken) return;
    
    try {
      const response = await fetch(`/api/shared-workflow/${shareToken}/step/5/data`);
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
      toast({
        title: 'Error Loading Data',
        description: 'Failed to load key tasks. Please refresh the page.',
        variant: 'destructive',
      });
    }
  };
  
  // Fetch all previous step data in parallel
  const fetchAllStepData = async (): Promise<Record<string, any>> => {
    const stepPromises = [1, 2, 3, 4].map(async (step) => {
      try {
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/${step}/data`);
        if (response.ok) {
          const data = await response.json();
          return { [`step${step}Data`]: data.stepData || data };
        }
      } catch (error) {
        console.error(`Failed to fetch step ${step} data:`, error);
      }
      return { [`step${step}Data`]: {} };
    });
    
    const results = await Promise.all(stepPromises);
    return results.reduce((acc, curr) => ({ ...acc, ...curr }), {});
  };
  
  // Generate key tasks based on all previous data
  const generateKeyTasks = async () => {
    if (!shareToken) {
      toast({
        title: 'Error',
        description: 'Missing required information to generate key tasks',
        variant: 'destructive',
      });
      return;
    }
    
    setIsGenerating(true);
    
    try {
      // Fetch all step data in parallel for better performance
      const stepsData = await fetchAllStepData();
      
      // Generate key tasks based on all previous data
      const response = await fetch(`/api/shared-workflow/${shareToken}/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stepsData)
      });
      
      if (response.ok) {
        // Reload the data after generation
        await loadKeyTasksData();
        toast({
          title: 'Success',
          description: 'Key tasks generated successfully!',
        });
      } else {
        const error = await response.json();
        console.error('Failed to generate key tasks:', error);
        toast({
          title: 'Generation Failed',
          description: error.message || 'Failed to generate key tasks. Please try again.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error generating key tasks:', error);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };
  
  return {
    sections,
    isGenerating,
    hasData,
    generateKeyTasks,
    refreshData: loadKeyTasksData,
  };
}