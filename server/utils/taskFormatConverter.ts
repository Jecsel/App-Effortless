/**
 * Utility to transform Key Tasks between different formats
 * Converts between categorized (4 outcomes) and flat EVA format
 */

interface TaskItem {
  title: string;
  description?: string;
  impactRating?: number;
  effortRating?: number;
  estimatedHours?: number;
  priority?: string;
}

interface CoreOutcome {
  outcomeName: string;
  successExplanation: string;
  tasks: TaskItem[];
}

interface EVATask {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  impactRating: number;
  effortRating: number;
  estimatedHours: number;
}

/**
 * Convert categorized Core Outcomes (4 categories) to flat EVA task format
 * Preserves category context by adding category prefix to task titles
 */
export function convertCoreOutcomesToEVAFormat(coreOutcomes: CoreOutcome[]): EVATask[] {
  const evaTasks: EVATask[] = [];
  
  // Process each category
  coreOutcomes.forEach((outcome) => {
    const categoryName = outcome.outcomeName || 'General';
    const categoryPrefix = getCategoryPrefix(categoryName);
    
    // Process each task in the category
    outcome.tasks.forEach((task) => {
      // Add category context to the title
      const titleWithCategory = `[${categoryPrefix}] ${task.title}`;
      
      // Combine description with success explanation for context
      let fullDescription = task.description || '';
      if (!fullDescription && outcome.successExplanation) {
        fullDescription = `Contributing to: ${outcome.successExplanation}`;
      } else if (fullDescription && outcome.successExplanation) {
        fullDescription = `${task.description}\n\nOutcome: ${outcome.successExplanation}`;
      }
      
      // Map priority based on impact and effort ratings
      const priority = determinePriority(
        task.impactRating || 7,
        task.effortRating || 5
      );
      
      evaTasks.push({
        title: titleWithCategory,
        description: fullDescription || task.title,
        priority: task.priority as any || priority,
        impactRating: task.impactRating || 7,
        effortRating: task.effortRating || 5,
        estimatedHours: task.estimatedHours || 2
      });
    });
  });
  
  return evaTasks;
}

/**
 * Convert flat task array to categorized Core Outcomes structure
 * Used when receiving tasks from EVA or other flat sources
 */
export function convertFlatTasksToCoreOutcomes(tasks: EVATask[]): CoreOutcome[] {
  const outcomeMap = new Map<string, CoreOutcome>();
  
  tasks.forEach((task) => {
    // Extract category from title if present
    const categoryMatch = task.title.match(/^\[([^\]]+)\]/);
    let category = 'General';
    let cleanTitle = task.title;
    
    if (categoryMatch) {
      category = expandCategoryName(categoryMatch[1]);
      cleanTitle = task.title.substring(categoryMatch[0].length).trim();
    } else {
      // Try to determine category from content
      category = determineCategory(task.title, task.description);
    }
    
    // Get or create outcome group
    if (!outcomeMap.has(category)) {
      outcomeMap.set(category, {
        outcomeName: category,
        successExplanation: getDefaultSuccessExplanation(category),
        tasks: []
      });
    }
    
    // Add task to appropriate outcome
    const outcome = outcomeMap.get(category)!;
    outcome.tasks.push({
      title: cleanTitle,
      description: task.description,
      impactRating: task.impactRating,
      effortRating: task.effortRating,
      estimatedHours: task.estimatedHours,
      priority: task.priority
    });
  });
  
  // Ensure we have all 4 required categories
  const requiredCategories = ['Communication', 'Bookkeeping', 'Operations/Compliance', 'Systems/Processes'];
  requiredCategories.forEach((category) => {
    if (!outcomeMap.has(category)) {
      outcomeMap.set(category, {
        outcomeName: category,
        successExplanation: getDefaultSuccessExplanation(category),
        tasks: []
      });
    }
  });
  
  // Convert map to array in consistent order
  return requiredCategories
    .map(category => outcomeMap.get(category)!)
    .filter(outcome => outcome.tasks.length > 0);
}

/**
 * Get abbreviated prefix for category names
 */
function getCategoryPrefix(categoryName: string): string {
  const prefixMap: Record<string, string> = {
    'Communication': 'COMM',
    'Bookkeeping': 'BOOK',
    'Operations/Compliance': 'OPS',
    'Systems/Processes': 'SYS',
    'Operations': 'OPS',
    'Compliance': 'COMP',
    'Systems': 'SYS',
    'Processes': 'PROC'
  };
  
  return prefixMap[categoryName] || categoryName.substring(0, 4).toUpperCase();
}

/**
 * Expand abbreviated category names
 */
function expandCategoryName(abbreviation: string): string {
  const expansionMap: Record<string, string> = {
    'COMM': 'Communication',
    'BOOK': 'Bookkeeping',
    'OPS': 'Operations/Compliance',
    'SYS': 'Systems/Processes',
    'COMP': 'Compliance',
    'PROC': 'Processes'
  };
  
  return expansionMap[abbreviation.toUpperCase()] || abbreviation;
}

/**
 * Determine priority based on impact and effort ratings
 */
function determinePriority(impact: number, effort: number): 'high' | 'medium' | 'low' {
  // High impact, low effort = high priority
  // Low impact, high effort = low priority
  const score = (impact / effort) * 5;
  
  if (score >= 8 || impact >= 8) return 'high';
  if (score <= 3 || impact <= 3) return 'low';
  return 'medium';
}

/**
 * Determine category from task content
 */
function determineCategory(title: string, description: string): string {
  const content = `${title} ${description}`.toLowerCase();
  
  if (content.includes('email') || content.includes('call') || content.includes('meeting') || 
      content.includes('report') || content.includes('update') || content.includes('communication')) {
    return 'Communication';
  }
  
  if (content.includes('invoice') || content.includes('payment') || content.includes('financial') ||
      content.includes('accounting') || content.includes('bookkeep') || content.includes('expense')) {
    return 'Bookkeeping';
  }
  
  if (content.includes('compliance') || content.includes('regulation') || content.includes('process') ||
      content.includes('operation') || content.includes('procedure') || content.includes('standard')) {
    return 'Operations/Compliance';
  }
  
  if (content.includes('system') || content.includes('automat') || content.includes('software') ||
      content.includes('tool') || content.includes('database') || content.includes('workflow')) {
    return 'Systems/Processes';
  }
  
  return 'Operations/Compliance'; // Default category
}

/**
 * Get default success explanation for a category
 */
function getDefaultSuccessExplanation(category: string): string {
  const explanations: Record<string, string> = {
    'Communication': 'Streamlined communication processes that enhance client satisfaction and team collaboration',
    'Bookkeeping': 'Accurate and timely financial management that provides clear visibility into business performance',
    'Operations/Compliance': 'Efficient operational processes that maintain regulatory compliance and optimize resources',
    'Systems/Processes': 'Automated and documented systems that reduce manual work and create scalable processes'
  };
  
  return explanations[category] || 'Optimized processes for improved business efficiency';
}

/**
 * Format tasks for EVA sync endpoint
 */
export function formatTasksForEVASync(
  coreOutcomes: CoreOutcome[],
  contactData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    company?: string;
    ghlContactId?: string;
  },
  meetingData: {
    meetingId: string;
    title: string;
    date: string;
  }
) {
  // Convert categorized tasks to flat EVA format
  const evaTasks = convertCoreOutcomesToEVAFormat(coreOutcomes);
  
  // Build the sync payload
  return {
    success: true,
    data: {
      contacts: [{
        id: `contact-${Date.now()}`,
        ghlContactId: contactData.ghlContactId || '',
        firstName: contactData.firstName,
        lastName: contactData.lastName,
        email: contactData.email,
        phone: contactData.phone || '',
        companyName: contactData.company || '',
        meetingsWithTasks: [{
          meetingId: meetingData.meetingId,
          title: meetingData.title,
          date: meetingData.date,
          keyTasks: evaTasks
        }]
      }]
    }
  };
}