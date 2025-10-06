/**
 * Data transformation utilities for converting between API format and frontend camelCase format
 */

import { 
  fieldMappings, 
  getCamelCaseFieldName, 
  getApiFieldName,
  toCamelCase,
  toTitleCase,
  type SectionName 
} from './fieldNameMappings';

/**
 * Transform a section's fields from API format to camelCase
 */
function transformSectionToCamelCase(sectionData: any, sectionName: SectionName): any {
  if (!sectionData) {
    return sectionData;
  }

  // Handle array of field objects (API response format)
  if (Array.isArray(sectionData)) {
    const transformed: any = {};
    
    for (const fieldObj of sectionData) {
      if (fieldObj && typeof fieldObj === 'object' && fieldObj.fieldName) {
        // Convert field name to camelCase and use as key
        const camelCaseFieldName = getCamelCaseFieldName(fieldObj.fieldName, sectionName);
        
        // Preserve the entire field object structure (excluding fieldName since it becomes the key)
        const { fieldName, ...fieldDataWithoutName } = fieldObj;
        
        // If the field object has nested structure (value, dataSource, confidence, metadata, etc.)
        // preserve it all. If it's just a simple value, keep that structure too.
        transformed[camelCaseFieldName] = fieldDataWithoutName;
      }
    }
    
    return transformed;
  }
  
  // Handle object with field names as keys (Title Case from database)
  if (typeof sectionData === 'object') {
    const transformed: any = {};
    
    // Debug log to see what we're transforming
    console.log(`Transforming section ${sectionName}:`, Object.keys(sectionData));
    
    for (const [apiFieldName, fieldData] of Object.entries(sectionData)) {
      const camelCaseFieldName = getCamelCaseFieldName(apiFieldName, sectionName);
      
      // Debug log the transformation
      console.log(`  ${apiFieldName} -> ${camelCaseFieldName}`);
      
      // Preserve the full field structure including metadata and sourceQuotes
      transformed[camelCaseFieldName] = fieldData;
    }
    
    console.log(`Transformed keys for ${sectionName}:`, Object.keys(transformed));
    return transformed;
  }

  return sectionData;
}

/**
 * Transform a section's fields from camelCase to API format
 */
function transformSectionToApi(sectionData: any, sectionName: SectionName): any {
  if (!sectionData || typeof sectionData !== 'object') {
    return sectionData;
  }

  // If the original data structure expects an array, convert back to array
  // For now, we'll keep it as an object since the save endpoint expects individual fields
  const transformed: any = {};
  
  for (const [camelCaseFieldName, fieldData] of Object.entries(sectionData)) {
    const apiFieldName = getApiFieldName(camelCaseFieldName, sectionName);
    transformed[apiFieldName] = fieldData;
  }
  
  return transformed;
}

/**
 * Transform entire submission data from API format to camelCase format
 */
export function transformApiToCamelCase(data: any): any {
  if (!data) return data;

  const transformed = { ...data };

  // Transform personal_details -> personalDetails with camelCase field names
  // Handle both snake_case and camelCase from API
  if (data.personal_details) {
    transformed.personalDetails = transformSectionToCamelCase(
      data.personal_details, 
      'personalDetails'
    );
    delete transformed.personal_details;
  } else if (data.personalDetails) {
    // Backend might already send camelCase key but with Title Case field names
    transformed.personalDetails = transformSectionToCamelCase(
      data.personalDetails, 
      'personalDetails'
    );
  }

  // Transform business_details -> businessDetails with camelCase field names
  if (data.business_details) {
    transformed.businessDetails = transformSectionToCamelCase(
      data.business_details, 
      'businessDetails'
    );
    delete transformed.business_details;
  } else if (data.businessDetails) {
    // Backend might already send camelCase key but with Title Case field names
    transformed.businessDetails = transformSectionToCamelCase(
      data.businessDetails, 
      'businessDetails'
    );
  }

  // Transform operation_details -> operationDetails with camelCase field names
  if (data.operation_details) {
    transformed.operationDetails = transformSectionToCamelCase(
      data.operation_details, 
      'operationDetails'
    );
    delete transformed.operation_details;
  } else if (data.operationDetails) {
    // Backend might already send camelCase key but with Title Case field names
    transformed.operationDetails = transformSectionToCamelCase(
      data.operationDetails, 
      'operationDetails'
    );
  }

  // Transform core_role_objectives -> coreRoleObjectives
  if (data.core_role_objectives) {
    transformed.coreRoleObjectives = data.core_role_objectives;
    delete transformed.core_role_objectives;
  }

  // Transform key_tasks -> keyTasks
  if (data.key_tasks) {
    transformed.keyTasks = data.key_tasks;
    delete transformed.key_tasks;
  }

  // Transform steps if they exist (for structured form data)
  if (transformed.steps && Array.isArray(transformed.steps)) {
    transformed.steps = transformed.steps.map((step: any) => {
      if (!step.fields) return step;

      let sectionName: SectionName | null = null;
      
      // Determine section name based on step number
      switch (step.step) {
        case 1:
          sectionName = 'personalDetails';
          break;
        case 2:
          sectionName = 'businessDetails';
          break;
        case 3:
          sectionName = 'operationDetails';
          break;
        case 4:
          sectionName = 'coreRoleObjectives';
          break;
        case 5:
          sectionName = 'keyTasks';
          break;
      }

      if (sectionName) {
        return {
          ...step,
          fields: transformSectionToCamelCase(step.fields, sectionName)
        };
      }
      
      return step;
    });
  }

  return transformed;
}

/**
 * Transform entire submission data from camelCase format back to API format
 */
export function transformCamelCaseToApi(data: any): any {
  if (!data) return data;

  const transformed = { ...data };

  // Transform personalDetails -> personal_details with API field names
  if (data.personalDetails) {
    transformed.personal_details = transformSectionToApi(
      data.personalDetails, 
      'personalDetails'
    );
    delete transformed.personalDetails;
  }

  // Transform businessDetails -> business_details with API field names
  if (data.businessDetails) {
    transformed.business_details = transformSectionToApi(
      data.businessDetails, 
      'businessDetails'
    );
    delete transformed.business_details;
  }

  // Transform operationDetails -> operation_details with API field names
  if (data.operationDetails) {
    transformed.operation_details = transformSectionToApi(
      data.operationDetails, 
      'operationDetails'
    );
    delete transformed.operation_details;
  }

  // Transform coreRoleObjectives -> core_role_objectives
  if (data.coreRoleObjectives) {
    transformed.core_role_objectives = data.coreRoleObjectives;
    delete transformed.coreRoleObjectives;
  }

  // Transform keyTasks -> key_tasks
  if (data.keyTasks) {
    transformed.key_tasks = data.keyTasks;
    delete transformed.keyTasks;
  }

  // Transform steps if they exist (for structured form data)
  if (transformed.steps && Array.isArray(transformed.steps)) {
    transformed.steps = transformed.steps.map((step: any) => {
      if (!step.fields) return step;

      let sectionName: SectionName | null = null;
      
      // Determine section name based on step number
      switch (step.step) {
        case 1:
          sectionName = 'personalDetails';
          break;
        case 2:
          sectionName = 'businessDetails';
          break;
        case 3:
          sectionName = 'operationDetails';
          break;
        case 4:
          sectionName = 'coreRoleObjectives';
          break;
        case 5:
          sectionName = 'keyTasks';
          break;
      }

      if (sectionName) {
        return {
          ...step,
          fields: transformSectionToApi(step.fields, sectionName)
        };
      }
      
      return step;
    });
  }

  return transformed;
}

/**
 * Transform field definitions from API format to camelCase
 */
export function transformFieldDefinitionsToCamelCase(fieldDefinitions: any[]): any[] {
  return fieldDefinitions.map(field => {
    let sectionName: SectionName | null = null;
    
    // Determine section name based on step number
    switch (field.step) {
      case 1:
        sectionName = 'personalDetails';
        break;
      case 2:
        sectionName = 'businessDetails';
        break;
      case 3:
        sectionName = 'operationDetails';
        break;
      case 4:
        sectionName = 'coreRoleObjectives';
        break;
      case 5:
        sectionName = 'keyTasks';
        break;
    }

    if (sectionName) {
      const camelCaseFieldName = getCamelCaseFieldName(field.fieldLabel || field.fieldName, sectionName);
      return {
        ...field,
        fieldName: camelCaseFieldName,
        originalFieldName: field.fieldName, // Keep reference to original
        fieldLabel: field.fieldLabel // Keep original label for display if needed
      };
    }

    return field;
  });
}

/**
 * Transform a single field value for saving (camelCase to API format)
 */
export function transformFieldForSave(
  stepNumber: number, 
  fieldName: string, 
  value: any
): { fieldName: string; value: any } {
  let sectionName: SectionName | null = null;
  
  switch (stepNumber) {
    case 1:
      sectionName = 'personalDetails';
      break;
    case 2:
      sectionName = 'businessDetails';
      break;
    case 3:
      sectionName = 'operationDetails';
      break;
    case 4:
      sectionName = 'coreRoleObjectives';
      break;
    case 5:
      sectionName = 'keyTasks';
      break;
  }

  if (sectionName) {
    const apiFieldName = getApiFieldName(fieldName, sectionName);
    return { fieldName: apiFieldName, value };
  }

  return { fieldName, value };
}