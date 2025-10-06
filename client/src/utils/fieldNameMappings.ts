/**
 * Bidirectional field name mappings between API format (Title Case With Spaces) 
 * and frontend format (camelCase)
 */

export const fieldMappings = {
  // Step 1: Personal Details
  personalDetails: {
    "Full Name": "fullName",
    "Email": "email",
    "Mobile": "mobile",
    "Birthday": "birthday",
    "Passions": "passions",
    "Personality": "personality",
    "Tech Comfort Level": "techComfortLevel",
    "Free Time Activities": "freeTimeActivities",
    "Current Reading": "currentReading"
  },
  
  // Step 2: Business Details
  businessDetails: {
    "Business Overview": "businessOverview",
    "Business Running Length": "businessRunningLength",
    "Industry Type": "industryType",
    "Primary Client Types": "primaryClientTypes",
    "Social Pages": "socialPages",
    "Software Tools Used": "softwareToolsUsed",
    "Website": "website",
    "Core Company Values": "coreCompanyValues",
    "Business Description": "businessDescription",
    "Current Software Tools": "currentSoftwareTools"
  },
  
  // Step 3: Operation Details
  operationDetails: {
    "Current Challenges": "currentChallenges",
    "Full-Time Employees": "fullTimeEmployees",
    "Time Allocation": "timeAllocation",
    "Goals 12 Months": "goals12Months",
    "Team Structure": "teamStructure",
    "Removed Challenges": "removedChallenges",
    "Current Tools": "currentTools",
    "Process Improvements": "processImprovements",
    "Efficiency Metrics": "efficiencyMetrics",
    "Workflow Optimization": "workflowOptimization",
    "Technology Gaps": "technologyGaps",
    "Resource Constraints": "resourceConstraints",
    "Performance Bottlenecks": "performanceBottlenecks",
    "Busy Impact Data": "busyImpactData",
    "Time Allocation Data": "timeAllocationData",
    "Team Structure Data": "teamStructureData"
  },
  
  // Step 4: Core Role Objectives
  coreRoleObjectives: {
    "Core Role Objectives": "coreRoleObjectives",
    "Objectives": "objectives",
    "Role Objectives": "roleObjectives"
  },
  
  // Step 5: Key Tasks
  keyTasks: {
    "Key Tasks": "keyTasks",
    "Tasks": "tasks",
    "Task List": "taskList",
    "Communication": "communication",
    "Bookkeeping": "bookkeeping",
    "Operations Compliance": "operationsCompliance",
    "Systems Processes": "systemsProcesses"
  }
} as const;

// Type for section names
export type SectionName = keyof typeof fieldMappings;

// Type for API field names per section
export type ApiFieldName<T extends SectionName> = keyof typeof fieldMappings[T];

// Type for camelCase field names per section
export type CamelCaseFieldName<T extends SectionName> = typeof fieldMappings[T][keyof typeof fieldMappings[T]];

/**
 * Get camelCase field name from API field name
 */
export function getCamelCaseFieldName(apiFieldName: string, section: SectionName): string {
  const mapping = fieldMappings[section] as Record<string, string>;
  return mapping[apiFieldName] || toCamelCase(apiFieldName);
}

/**
 * Get API field name from camelCase field name
 */
export function getApiFieldName(camelCaseFieldName: string, section: SectionName): string {
  const mapping = fieldMappings[section] as Record<string, string>;
  const reverseMapping = Object.entries(mapping).reduce((acc, [api, camel]) => {
    acc[camel] = api;
    return acc;
  }, {} as Record<string, string>);
  
  return reverseMapping[camelCaseFieldName] || toTitleCase(camelCaseFieldName);
}

/**
 * Convert string to camelCase (fallback for unmapped fields)
 */
export function toCamelCase(str: string): string {
  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => {
      return index === 0 ? word.toLowerCase() : word.toUpperCase();
    })
    .replace(/\s+/g, '');
}

/**
 * Convert camelCase to Title Case (fallback for unmapped fields)
 */
export function toTitleCase(str: string): string {
  const result = str.replace(/([A-Z])/g, ' $1');
  return result.charAt(0).toUpperCase() + result.slice(1);
}

/**
 * Get all camelCase field names for a section
 */
export function getCamelCaseFieldNames(section: SectionName): string[] {
  const mapping = fieldMappings[section] as Record<string, string>;
  return Object.values(mapping);
}

/**
 * Get all API field names for a section
 */
export function getApiFieldNames(section: SectionName): string[] {
  const mapping = fieldMappings[section] as Record<string, string>;
  return Object.keys(mapping);
}