// Custom hook for managing Key Tasks data and generation
import { useState, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';

// Type definitions for Key Tasks data structures
interface TaskItem {
  title?: string;
  text?: string;
  name?: string;
  description?: string;
  estimatedHours?: number;
  impactRating?: number;
  effortRating?: number;
  priority?: string;
}

interface CoreOutcomeTask {
  successExplanation?: string;
  tasks: (string | TaskItem)[];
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
  updateSection: (sectionId: string, newContent: string) => void;
  pendingTasks: TaskSection[] | null;
  acceptPendingTasks: () => Promise<void>;
  rejectPendingTasks: () => void;
}

// Utility function to parse core outcomes into sections
function parseCoreOutcomes(coreOutcomes: any): TaskSection[] {
  const sections: TaskSection[] = [];
  
  // Handle array format (e.g., from coreOutcomes array)
  if (Array.isArray(coreOutcomes)) {
    coreOutcomes.forEach((outcome: any) => {
      if (outcome && outcome.tasks && outcome.tasks.length > 0) {
        let content = '';
        
        // Get the category name dynamically
        const categoryName = outcome.outcomeName || outcome.category || outcome.name || 'Category';
        
        // Add success explanation if available
        if (outcome.successExplanation) {
          content += `Success Criteria: ${outcome.successExplanation}\n\n`;
        }
        
        // Add tasks
        content += 'Tasks:\n';
        outcome.tasks.forEach((task: any, i: number) => {
          // Handle both string and object formats
          if (typeof task === 'string') {
            // Remove "Task X:" prefix if present
            const cleanedTask = task.replace(/^Task \d+:\s*/i, '');
            content += `• ${cleanedTask}\n`;
          } else if (typeof task === 'object' && task !== null) {
            // Extract task details from object
            let taskTitle = task.title || task.text || task.name || 'Untitled Task';
            // Remove "Task X:" prefix if present
            taskTitle = taskTitle.replace(/^Task \d+:\s*/i, '');
            content += `• ${taskTitle}\n`;
            
            // Add description if available
            if (task.description && task.description !== taskTitle) {
              content += `   ${task.description}\n`;
            }
            
            // Add metrics if available
            if (task.estimatedHours) {
              content += `   Estimated Hours: ${task.estimatedHours} hrs\n`;
            }
            if (task.impactRating !== undefined && task.effortRating !== undefined) {
              content += `   Impact: ${task.impactRating}/10, Effort: ${task.effortRating}/10\n`;
            }
            if (task.priority) {
              content += `   Priority: ${task.priority}\n`;
            }
            content += '\n'; // Add extra line break between tasks for readability
          }
        });
        
        sections.push({
          id: categoryName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          title: categoryName.toUpperCase(),
          content: content.trim(),
          defaultOpen: sections.length === 0 // First section open by default
        });
      }
    });
  } 
  // Handle object format (for backward compatibility)
  else if (typeof coreOutcomes === 'object' && coreOutcomes !== null) {
    Object.entries(coreOutcomes).forEach(([category, outcome]: [string, any]) => {
      if (outcome && outcome.tasks && outcome.tasks.length > 0) {
        let content = '';
        
        // Use the category name from the object or the key
        const categoryName = outcome.outcomeName || category;
        
        // Add success explanation if available
        if (outcome.successExplanation) {
          content += `Success Criteria: ${outcome.successExplanation}\n\n`;
        }
        
        // Add tasks
        content += 'Tasks:\n';
        outcome.tasks.forEach((task: any, i: number) => {
          // Handle both string and object formats
          if (typeof task === 'string') {
            // Remove "Task X:" prefix if present
            const cleanedTask = task.replace(/^Task \d+:\s*/i, '');
            content += `• ${cleanedTask}\n`;
          } else if (typeof task === 'object' && task !== null) {
            // Extract task details from object
            let taskTitle = task.title || task.text || task.name || 'Untitled Task';
            // Remove "Task X:" prefix if present
            taskTitle = taskTitle.replace(/^Task \d+:\s*/i, '');
            content += `• ${taskTitle}\n`;
            
            // Add description if available
            if (task.description && task.description !== taskTitle) {
              content += `   ${task.description}\n`;
            }
            
            // Add metrics if available
            if (task.estimatedHours) {
              content += `   Estimated Hours: ${task.estimatedHours} hrs\n`;
            }
            if (task.impactRating !== undefined && task.effortRating !== undefined) {
              content += `   Impact: ${task.impactRating}/10, Effort: ${task.effortRating}/10\n`;
            }
            if (task.priority) {
              content += `   Priority: ${task.priority}\n`;
            }
            content += '\n'; // Add extra line break between tasks for readability
          }
        });
        
        sections.push({
          id: categoryName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          title: categoryName.toUpperCase(),
          content: content.trim(),
          defaultOpen: sections.length === 0 // First section open by default
        });
      }
    });
  }
  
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
      // Remove "Task X:" prefix if present
      const cleanedTask = task.replace(/^Task \d+:\s*/i, '');
      content += `• ${cleanedTask}\n`;
    } else if (typeof task === 'object' && task !== null) {
      // Handle object format - check for various property names
      let taskText = task.title || task.description || task.text || task.name;
      if (taskText) {
        // Remove "Task X:" prefix if present
        taskText = taskText.replace(/^Task \d+:\s*/i, '');
        content += `• ${taskText}\n`;
        // Add additional details if available
        if (task.details) {
          content += `   Details: ${task.details}\n`;
        }
        if (task.estimatedHours) {
          content += `   Estimated Hours: ${task.estimatedHours} hrs/week\n`;
        }
        if (task.impactRating && task.effortRating) {
          content += `   Impact: ${task.impactRating}/10, Effort: ${task.effortRating}/10\n`;
        }
      } else {
        // If object doesn't have expected properties, stringify it for debugging
        console.warn('Unexpected task object format:', task);
        content += `${i + 1}. ${JSON.stringify(task)}\n`;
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
  const [pendingTasks, setPendingTasks] = useState<TaskSection[] | null>(null);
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
  
  // Fetch only Step 4 data (Core Role Objectives)
  const fetchObjectivesData = async (): Promise<Record<string, any>> => {
    try {
      const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
      if (response.ok) {
        const data = await response.json();
        return { step4Data: data.stepData || data };
      }
    } catch (error) {
      console.error('Failed to fetch objectives data:', error);
    }
    return { step4Data: {} };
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
      // Fetch only Step 4 data (Core Role Objectives)
      const objectivesData = await fetchObjectivesData();
      
      // Generate key tasks based on objectives only
      const response = await fetch(`/api/shared-workflow/${shareToken}/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(objectivesData)
      });
      
      if (response.ok) {
        const result = await response.json();
        
        // If we already have tasks, show comparison dialog
        if (hasData && sections.length > 0) {
          // Build the new task sections from the result
          const newTaskSections = buildSections({
            stepData: {
              coreOutcomes: result.coreOutcomes,
              keyTasks: result.keyTasks
            }
          });
          
          if (newTaskSections.length > 0) {
            setPendingTasks(newTaskSections);
            toast({
              title: 'Tasks Generated',
              description: 'Review the new tasks and decide which version to use.',
            });
          }
        } else {
          // No existing tasks, just load the new ones
          await loadKeyTasksData();
          toast({
            title: 'Success',
            description: 'Key tasks generated successfully!',
          });
        }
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
  
  // Accept the pending tasks and replace current ones
  const acceptPendingTasks = async () => {
    if (!pendingTasks) return;
    
    setSections(pendingTasks);
    setPendingTasks(null);
    toast({
      title: 'Tasks Updated',
      description: 'New key tasks have been applied successfully.',
    });
  };
  
  // Reject the pending tasks and keep current ones
  const rejectPendingTasks = () => {
    setPendingTasks(null);
    toast({
      title: 'Tasks Retained',
      description: 'Current key tasks have been kept.',
    });
  };
  
  // Update a specific section's content after refinement
  const updateSection = (sectionId: string, newContent: string) => {
    setSections(prevSections => 
      prevSections.map(section => 
        section.id === sectionId 
          ? { ...section, content: newContent }
          : section
      )
    );
  };

  return {
    sections,
    isGenerating,
    hasData,
    generateKeyTasks,
    refreshData: loadKeyTasksData,
    updateSection,
    pendingTasks,
    acceptPendingTasks,
    rejectPendingTasks,
  };
}