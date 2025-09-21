import * as Sentry from '@sentry/react';

export interface FieldStatus {
  name: string;
  category: 'ghl' | 'ai' | 'mixed';
  expectedSource: 'ghl' | 'ai' | 'both';
  actualSource: 'ghl_linked' | 'ghl_auto_match' | 'ai_analysis' | 'user_input' | 'none';
  isPopulated: boolean;
  value?: any;
  confidence?: number;
  ghlMatchConfidence?: number;
  timestamp?: string;
}

export interface StepFieldAnalysis {
  shareToken: string;
  stepNumber: number;
  meetingId?: number;
  ghlContactId?: string;
  hasTranscript: boolean;
  fields: FieldStatus[];
  metadata: {
    pageLoadTime: string;
    timeSinceShareCreated?: number;
    analysisAttempts?: number;
    lastAnalysisTimestamp?: string;
    ghlConnectionType?: 'linked' | 'auto_matched' | 'none';
  };
}

// Field definitions by step
export const FIELD_DEFINITIONS = {
  step1: {
    ghl: ['fullName', 'email', 'mobile', 'birthday'],
    ai: ['passions', 'personality', 'techComfortLevel', 'freeTimeActivities', 'currentReading']
  },
  step2: {
    ghl: ['website'],
    ai: ['industryType', 'businessDescription', 'primaryClientTypes', 'coreCompanyValues', 'currentSoftwareTools'],
    mixed: ['socialPages', 'businessRunningLength']
  },
  step3: {
    ai: ['currentChallenges', 'goals12Months', 'timeAllocation', 'teamStructure', 'busyImpact']
  },
  step4: {
    ai: ['coreObjectives']
  },
  step5: {
    ai: ['keyTasks', 'talentWorkHours', 'talentWorkTimezone']
  }
};

// Critical fields that must be populated
export const CRITICAL_FIELDS = {
  step1: {
    ghl: ['fullName', 'email', 'mobile'],
    ai: ['passions', 'personality'] // At least 2 should be filled
  },
  step2: {
    ghl: ['website'],
    ai: ['industryType', 'coreCompanyValues', 'primaryClientTypes']
  },
  step3: {
    ai: ['currentChallenges', 'goals12Months', 'busyImpact']
  },
  step4: {
    ai: ['coreObjectives']
  },
  step5: {
    ai: ['keyTasks']
  }
};

export function analyzeFieldStatus(
  stepNumber: number,
  data: any,
  metadata?: any,
  ghlData?: any
): FieldStatus[] {
  const fields: FieldStatus[] = [];
  const stepKey = `step${stepNumber}` as keyof typeof FIELD_DEFINITIONS;
  const fieldDefs = FIELD_DEFINITIONS[stepKey];
  
  if (!fieldDefs) return fields;

  // Analyze GHL fields
  if ('ghl' in fieldDefs && fieldDefs.ghl) {
    fieldDefs.ghl.forEach((fieldName: string) => {
      const value = data?.[fieldName];
      const ghlValue = ghlData?.[fieldName];
      
      fields.push({
        name: fieldName,
        category: 'ghl',
        expectedSource: 'ghl',
        actualSource: determineSource(value, ghlValue, metadata, fieldName),
        isPopulated: !!value && value !== '',
        value: value ? 'populated' : null, // Don't log PII
        ghlMatchConfidence: metadata?.ghlMatchConfidence,
        timestamp: metadata?.timestamp
      });
    });
  }

  // Analyze AI fields
  if (fieldDefs.ai) {
    fieldDefs.ai.forEach(fieldName => {
      const value = data?.[fieldName];
      const aiMetadata = metadata?.[`${fieldName}Analysis`] || metadata?.[`${fieldName}Evidence`];
      
      fields.push({
        name: fieldName,
        category: 'ai',
        expectedSource: 'ai',
        actualSource: determineAISource(value, aiMetadata, metadata, fieldName),
        isPopulated: Array.isArray(value) ? value.length > 0 : !!value && value !== '',
        value: value ? 'populated' : null,
        confidence: aiMetadata?.confidence || metadata?.confidence,
        timestamp: metadata?.analysisTimestamp
      });
    });
  }

  // Analyze mixed fields
  if ((fieldDefs as any).mixed) {
    (fieldDefs as any).mixed.forEach((fieldName: string) => {
      const value = data?.[fieldName];
      
      fields.push({
        name: fieldName,
        category: 'mixed',
        expectedSource: 'both',
        actualSource: determineSource(value, ghlData?.[fieldName], metadata, fieldName),
        isPopulated: Array.isArray(value) ? value.length > 0 : !!value && value !== '',
        value: value ? 'populated' : null,
        confidence: metadata?.confidence,
        timestamp: metadata?.timestamp
      });
    });
  }

  return fields;
}

function determineSource(
  value: any,
  ghlValue: any,
  metadata: any,
  fieldName: string
): 'ghl_linked' | 'ghl_auto_match' | 'ai_analysis' | 'user_input' | 'none' {
  if (!value) return 'none';
  
  if (metadata?.prefilledFrom === 'ghl_linked') return 'ghl_linked';
  if (metadata?.prefilledFrom === 'ghl_auto_match') return 'ghl_auto_match';
  if (metadata?.autoAnalyzed && metadata?.[`${fieldName}Evidence`]) return 'ai_analysis';
  if (ghlValue && value === ghlValue) return 'ghl_linked';
  if (value && !ghlValue && !metadata?.autoAnalyzed) return 'user_input';
  
  return 'none';
}

function determineAISource(
  value: any,
  aiMetadata: any,
  metadata: any,
  fieldName: string
): 'ai_analysis' | 'user_input' | 'none' {
  if (!value) return 'none';
  
  if (aiMetadata || metadata?.autoAnalyzed) return 'ai_analysis';
  if (value && !aiMetadata && !metadata?.autoAnalyzed) return 'user_input';
  
  return 'none';
}

export function calculateSeverity(analysis: StepFieldAnalysis): 'error' | 'warning' | 'info' {
  const stepKey = `step${analysis.stepNumber}` as keyof typeof CRITICAL_FIELDS;
  const criticalFields = CRITICAL_FIELDS[stepKey];
  
  if (!criticalFields) return 'info';

  const hasGHLConnection = analysis.metadata?.ghlConnectionType && 
                           analysis.metadata.ghlConnectionType !== 'none';
  
  // Check GHL critical fields - only flag as error if GHL connection exists
  if ('ghl' in criticalFields && criticalFields.ghl && hasGHLConnection) {
    const missingGHLFields = criticalFields.ghl.filter((fieldName: string) => {
      const field = analysis.fields.find(f => f.name === fieldName);
      return !field?.isPopulated;
    });
    
    if (missingGHLFields.length > 0) {
      return 'error'; // Missing critical GHL fields when GHL is connected
    }
  }

  // Check AI critical fields - only flag as error if transcript exists
  if (criticalFields.ai && analysis.hasTranscript) {
    const missingAIFields = criticalFields.ai.filter(fieldName => {
      const field = analysis.fields.find(f => f.name === fieldName);
      return !field?.isPopulated;
    });
    
    // If more than 50% of critical AI fields are missing despite having transcript
    if (missingAIFields.length > criticalFields.ai.length / 2) {
      return 'error';
    }
    
    // If some AI fields are missing but we have a transcript
    if (missingAIFields.length > 0) {
      return 'warning';
    }
  }
  
  // Check if any fields are populated at all
  const populatedFields = analysis.fields.filter(f => f.isPopulated).length;
  if (populatedFields === 0 && !hasGHLConnection && !analysis.hasTranscript) {
    return 'info'; // No sources available, empty form is expected
  }

  // Check for low confidence scores
  const aiFields = analysis.fields.filter(f => f.category === 'ai' && f.isPopulated);
  const avgConfidence = aiFields.length > 0
    ? aiFields.reduce((sum, f) => sum + (f.confidence || 0), 0) / aiFields.length
    : 1;
  
  if (avgConfidence < 0.3) return 'error';
  if (avgConfidence < 0.6) return 'warning';
  
  return 'info';
}

export function trackFieldAnalysis(analysis: StepFieldAnalysis) {
  const severity = calculateSeverity(analysis);
  
  // Calculate summary statistics
  const ghlFields = analysis.fields.filter(f => f.category === 'ghl');
  const aiFields = analysis.fields.filter(f => f.category === 'ai');
  const populatedGHL = ghlFields.filter(f => f.isPopulated);
  const populatedAI = aiFields.filter(f => f.isPopulated);
  
  const avgAIConfidence = populatedAI.length > 0
    ? populatedAI.reduce((sum, f) => sum + (f.confidence || 0), 0) / populatedAI.length
    : 0;

  const hasGHLConnection = analysis.metadata?.ghlConnectionType && 
                           analysis.metadata.ghlConnectionType !== 'none';

  // Prepare the event
  const eventData = {
    shareToken: analysis.shareToken,
    stepNumber: analysis.stepNumber,
    meetingId: analysis.meetingId,
    hasGHLConnection,
    ghlContactId: analysis.ghlContactId,
    hasTranscript: analysis.hasTranscript,
    severity,
    
    // Summary stats
    ghlFieldsExpected: ghlFields.length,
    ghlFieldsPopulated: populatedGHL.length,
    aiFieldsExpected: aiFields.length,
    aiFieldsPopulated: populatedAI.length,
    averageAIConfidence: avgAIConfidence,
    
    // Field details
    ghlFields: {
      expected: ghlFields.map(f => f.name),
      populated: populatedGHL.map(f => f.name),
      missing: ghlFields.filter(f => !f.isPopulated).map(f => f.name),
      sources: populatedGHL.reduce((acc, f) => {
        acc[f.actualSource] = (acc[f.actualSource] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    },
    
    aiFields: {
      expected: aiFields.map(f => f.name),
      populated: populatedAI.map(f => f.name),
      missing: aiFields.filter(f => !f.isPopulated).map(f => f.name),
      avgConfidence: avgAIConfidence,
      lowConfidenceFields: populatedAI.filter(f => (f.confidence || 0) < 0.5).map(f => ({
        name: f.name,
        confidence: f.confidence
      }))
    },
    
    fieldDetails: analysis.fields.map(f => ({
      name: f.name,
      category: f.category,
      populated: f.isPopulated,
      source: f.actualSource,
      confidence: f.confidence,
      hasValue: f.isPopulated
    })),
    
    metadata: analysis.metadata
  };

  // Only send to Sentry if there's a warning or error
  // Info level field status is normal operation and should not clutter Sentry
  if (severity === 'warning' || severity === 'error') {
    Sentry.captureEvent({
      message: `Shared Analysis Field Status - Step ${analysis.stepNumber}`,
      level: severity as Sentry.SeverityLevel,
      tags: {
        shareToken: analysis.shareToken,
        stepNumber: String(analysis.stepNumber),
        hasGHLConnection: String(hasGHLConnection),
        hasTranscript: String(analysis.hasTranscript),
        severity,
        component: 'shared_analysis_fields'
      },
      extra: eventData,
      contexts: {
        fieldAnalysis: {
          ghlCompletion: `${populatedGHL.length}/${ghlFields.length}`,
          aiCompletion: `${populatedAI.length}/${aiFields.length}`,
          avgConfidence: avgAIConfidence.toFixed(2),
          ghlConnectionType: analysis.metadata.ghlConnectionType || 'none'
        }
      }
    });
  }

  // Also log to console in development
  if (process.env.NODE_ENV === 'development') {
    console.log(`[Field Analysis] Step ${analysis.stepNumber}`, {
      severity,
      ghl: `${populatedGHL.length}/${ghlFields.length}`,
      ai: `${populatedAI.length}/${aiFields.length}`,
      confidence: avgAIConfidence.toFixed(2),
      missing: [
        ...ghlFields.filter(f => !f.isPopulated).map(f => `GHL:${f.name}`),
        ...aiFields.filter(f => !f.isPopulated).map(f => `AI:${f.name}`)
      ]
    });
  }

  return eventData;
}

// Helper to track when a step loads
export function trackStepLoad(
  stepNumber: number,
  shareToken: string,
  data: any,
  metadata?: any,
  options?: {
    meetingId?: number;
    ghlContactId?: string;
    hasTranscript?: boolean;
    ghlData?: any;
    shareCreatedAt?: string;
  }
) {
  const fields = analyzeFieldStatus(stepNumber, data, metadata, options?.ghlData);
  
  const analysis: StepFieldAnalysis = {
    shareToken,
    stepNumber,
    meetingId: options?.meetingId,
    ghlContactId: options?.ghlContactId,
    hasTranscript: options?.hasTranscript || false,
    fields,
    metadata: {
      pageLoadTime: new Date().toISOString(),
      timeSinceShareCreated: options?.shareCreatedAt 
        ? Math.floor((Date.now() - new Date(options.shareCreatedAt).getTime()) / 1000)
        : undefined,
      analysisAttempts: metadata?.analysisAttempts,
      lastAnalysisTimestamp: metadata?.analysisTimestamp,
      ghlConnectionType: metadata?.prefilledFrom === 'ghl_linked' ? 'linked'
        : metadata?.prefilledFrom === 'ghl_auto_match' ? 'auto_matched'
        : 'none'
    }
  };

  return trackFieldAnalysis(analysis);
}