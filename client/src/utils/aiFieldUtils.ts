// Utility functions for AI field consistency

interface AIFieldConfig {
  iconColor: string;
  badgeColor: string;
  tooltipBorder: string;
  analysisLabel: string;
}

export const AI_FIELD_CONFIGS: Record<string, AIFieldConfig> = {
  sales: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Sales Analysis'
  },
  business: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Business Analysis'
  },
  personality: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Personality Analysis'
  },
  passion: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Passion Analysis'
  },
  techComfort: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Technology Analysis'
  },
  freeTime: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Free Time Analysis'
  },
  currentReading: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Reading Analysis'
  },
  businessCore: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Business Core Analysis'
  },
  operational: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Operational Analysis'
  },
  roleObjectives: {
    iconColor: 'text-blue-500 hover:text-blue-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    tooltipBorder: 'border-blue-200',
    analysisLabel: 'Role Objectives Analysis'
  }
};

export function getAIFieldConfig(analysisType: string): AIFieldConfig {
  return AI_FIELD_CONFIGS[analysisType] || AI_FIELD_CONFIGS.sales;
}

export function formatConfidence(confidence?: number): string {
  if (!confidence) return '0';
  const percentageScore = confidence > 1 ? confidence : confidence * 100;
  return Math.round(percentageScore).toString();
}

export function formatEvidence(evidence: any[]): any[] {
  return evidence.map(item => ({
    quote: item.quote || item.text || item.evidence || '',
    speaker: item.speaker || 'Meeting Participant',
    timestamp: item.timestamp || '',
    reason: item.reason || '',
    confidence: item.confidence || 0
  }));
}

// CSS class constants for consistent styling
export const AI_FIELD_CLASSES = {
  container: 'flex items-center justify-between mb-2',
  icon: 'w-4 h-4 text-blue-500 cursor-help hover:text-blue-700 transition-colors',
  badge: 'text-xs bg-blue-100 text-blue-800 border-blue-300',
  tooltip: {
    container: 'max-w-md p-4 bg-white border border-blue-200 shadow-lg',
    header: 'flex items-center gap-2 pb-2 border-b border-blue-100',
    title: 'font-semibold text-blue-900',
    confidence: 'text-xs text-blue-700',
    quote: 'text-sm text-gray-700 italic leading-relaxed',
    speaker: 'font-medium text-gray-500',
    timestamp: 'text-blue-600',
    reason: 'text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded'
  }
};