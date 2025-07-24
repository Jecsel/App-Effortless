// Utility functions to prevent form ID conflicts in production

let formIdCounter = 0;

export function generateUniqueFormId(prefix: string = 'form'): string {
  formIdCounter++;
  return `${prefix}-${formIdCounter}-${Date.now()}`;
}

export function generateUniqueFieldId(fieldName: string, formId?: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return formId ? `${formId}-${fieldName}-${random}` : `field-${fieldName}-${timestamp}-${random}`;
}

// Reset counter for testing environments
export function resetFormIdCounter(): void {
  formIdCounter = 0;
}