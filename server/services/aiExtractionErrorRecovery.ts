import { db } from '../db';
import { meetings as meetingsTable, sharedAnalysisWorkflowSubmissions as sharedWorkflowSubmissionsTable } from '../../shared/schema';
import { eq, and, or, isNull, lt, sql } from 'drizzle-orm';
import { SharedAnalysisLogger as log } from '../utils/logger';

// Logger is already imported above as SharedAnalysisLogger

export interface RecoveryOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  fallbackToDefaults?: boolean;
  alertThreshold?: number;
}

export interface ExtractionError {
  meetingId: number;
  submissionId?: number;
  fieldName: string;
  errorType: 'parsing' | 'api_failure' | 'timeout' | 'validation' | 'rate_limit';
  errorMessage: string;
  attemptNumber: number;
  timestamp: Date;
  recovered?: boolean;
}

export class AIExtractionErrorRecovery {
  private static errorLog: Map<string, ExtractionError[]> = new Map();
  
  /**
   * Log an extraction error and determine if retry should be attempted
   */
  static async logError(
    meetingId: number,
    fieldName: string,
    errorType: ExtractionError['errorType'],
    errorMessage: string,
    options: RecoveryOptions = {}
  ): Promise<{ shouldRetry: boolean; attemptNumber: number; suggestedDelay: number }> {
    const { maxRetries = 3, retryDelayMs = 2000 } = options;
    
    const errorKey = `${meetingId}-${fieldName}`;
    const existingErrors = this.errorLog.get(errorKey) || [];
    
    const error: ExtractionError = {
      meetingId,
      fieldName,
      errorType,
      errorMessage,
      attemptNumber: existingErrors.length + 1,
      timestamp: new Date(),
      recovered: false
    };
    
    existingErrors.push(error);
    this.errorLog.set(errorKey, existingErrors);
    
    log.warn('AI extraction error logged', {
      meetingId,
      fieldName,
      errorType,
      attemptNumber: error.attemptNumber,
      maxRetries
    });
    
    // Determine retry strategy based on error type
    let shouldRetry = error.attemptNumber <= maxRetries;
    let suggestedDelay = retryDelayMs;
    
    switch (errorType) {
      case 'rate_limit':
        // Exponential backoff for rate limits
        suggestedDelay = Math.min(retryDelayMs * Math.pow(2, error.attemptNumber - 1), 30000);
        break;
        
      case 'api_failure':
        // Linear increase for API failures
        suggestedDelay = retryDelayMs * error.attemptNumber;
        break;
        
      case 'timeout':
        // Increase timeout with each retry
        suggestedDelay = retryDelayMs + (1000 * error.attemptNumber);
        break;
        
      case 'parsing':
      case 'validation':
        // Quick retry for parsing/validation errors
        shouldRetry = error.attemptNumber <= 2; // Limit to 2 retries for these
        suggestedDelay = 1000;
        break;
    }
    
    return { 
      shouldRetry, 
      attemptNumber: error.attemptNumber,
      suggestedDelay 
    };
  }
  
  /**
   * Mark an extraction as successfully recovered
   */
  static markRecovered(meetingId: number, fieldName: string): void {
    const errorKey = `${meetingId}-${fieldName}`;
    const errors = this.errorLog.get(errorKey);
    
    if (errors && errors.length > 0) {
      errors[errors.length - 1].recovered = true;
      log.info('AI extraction recovered', {
        meetingId,
        fieldName,
        attempts: errors.length
      });
    }
  }
  
  /**
   * Get fallback values for failed extractions based on industry
   */
  static getFallbackValues(industry: string, fieldName: string): any {
    const industryFallbacks: Record<string, Record<string, any>> = {
      'Plumbing': {
        primaryClientTypes: ['Residential homeowners', 'Commercial properties', 'Property managers'],
        coreCompanyValues: ['Quality workmanship', 'Reliable service', 'Fair pricing'],
        currentSoftwareTools: ['QuickBooks', 'Email', 'Phone']
      },
      'Electrical': {
        primaryClientTypes: ['Residential homeowners', 'Commercial businesses', 'Builders'],
        coreCompanyValues: ['Safety first', 'Licensed and insured', 'Quality work'],
        currentSoftwareTools: ['Xero', 'Email', 'Mobile apps']
      },
      'Building - Residential': {
        primaryClientTypes: ['Homeowners', 'Property developers', 'Real estate agents'],
        coreCompanyValues: ['Quality construction', 'On-time delivery', 'Customer satisfaction'],
        currentSoftwareTools: ['Project management software', 'Accounting software', 'Email']
      },
      'Building - Commercial': {
        primaryClientTypes: ['Commercial developers', 'Business owners', 'Government'],
        coreCompanyValues: ['Project excellence', 'Safety compliance', 'Timeline adherence'],
        currentSoftwareTools: ['Procore', 'Microsoft Office', 'Email']
      },
      'default': {
        primaryClientTypes: ['Business clients', 'Individual customers'],
        coreCompanyValues: ['Quality service', 'Customer satisfaction', 'Professional excellence'],
        currentSoftwareTools: ['Email', 'Phone', 'Basic accounting software']
      }
    };
    
    const fallbacks = industryFallbacks[industry] || industryFallbacks['default'];
    return fallbacks[fieldName] || null;
  }
  
  /**
   * Attempt recovery with alternative extraction methods
   */
  static async attemptAlternativeExtraction(
    meetingId: number,
    fieldName: string,
    transcriptText: string
  ): Promise<any | null> {
    try {
      // Simple keyword-based extraction as fallback
      const keywordMap: Record<string, string[]> = {
        primaryClientTypes: [
          'residential', 'commercial', 'homeowner', 'business', 
          'government', 'contractor', 'builder', 'developer'
        ],
        coreCompanyValues: [
          'quality', 'service', 'trust', 'reliable', 'professional',
          'honest', 'integrity', 'excellence', 'safety', 'innovation'
        ],
        currentSoftwareTools: [
          'quickbooks', 'xero', 'myob', 'excel', 'word', 'outlook',
          'servicem8', 'simpro', 'aroflo', 'fergus', 'tradify'
        ]
      };
      
      const keywords = keywordMap[fieldName];
      if (!keywords) return null;
      
      const textLower = transcriptText.toLowerCase();
      const found: string[] = [];
      
      // Search for keywords in transcript
      for (const keyword of keywords) {
        if (textLower.includes(keyword)) {
          // Capitalize first letter
          const formatted = keyword.charAt(0).toUpperCase() + keyword.slice(1);
          
          // Map to proper names
          const properNameMap: Record<string, string> = {
            'quickbooks': 'QuickBooks',
            'xero': 'Xero',
            'myob': 'MYOB',
            'excel': 'Microsoft Excel',
            'word': 'Microsoft Word',
            'outlook': 'Microsoft Outlook',
            'servicem8': 'ServiceM8',
            'simpro': 'simPRO',
            'aroflo': 'AroFlo',
            'fergus': 'Fergus',
            'tradify': 'Tradify'
          };
          
          found.push(properNameMap[keyword] || formatted);
        }
      }
      
      if (found.length > 0) {
        log.info('Alternative extraction successful', {
          meetingId,
          fieldName,
          itemsFound: found.length
        });
        return found;
      }
      
      return null;
    } catch (error) {
      log.error('Alternative extraction failed', { 
        meetingId, 
        fieldName, 
        error: String(error) 
      });
      return null;
    }
  }
  
  /**
   * Check if a meeting has too many failures and should be flagged
   */
  static async checkFailureThreshold(
    meetingId: number,
    alertThreshold: number = 5
  ): Promise<boolean> {
    const meetingErrors = Array.from(this.errorLog.entries())
      .filter(([key]) => key.startsWith(`${meetingId}-`))
      .flatMap(([, errors]) => errors);
    
    const unrecoveredErrors = meetingErrors.filter(e => !e.recovered);
    
    if (unrecoveredErrors.length >= alertThreshold) {
      log.error('Meeting extraction failure threshold exceeded', {
        meetingId,
        totalErrors: meetingErrors.length,
        unrecoveredErrors: unrecoveredErrors.length,
        threshold: alertThreshold
      });
      
      // Update meeting status to flag the issue
      try {
        await db.update(meetingsTable)
          .set({
            status: 'extraction_failed',
            lastError: `AI extraction failed for ${unrecoveredErrors.length} fields`
          })
          .where(eq(meetingsTable.id, meetingId));
      } catch (dbError) {
        log.error('Failed to update meeting status', { 
          meetingId, 
          error: String(dbError) 
        });
      }
      
      return true;
    }
    
    return false;
  }
  
  /**
   * Clean up old error logs to prevent memory issues
   */
  static cleanupOldErrors(hoursToKeep: number = 24): void {
    const cutoffTime = new Date(Date.now() - hoursToKeep * 60 * 60 * 1000);
    let cleanedCount = 0;
    
    for (const [key, errors] of Array.from(this.errorLog.entries())) {
      const recentErrors = errors.filter((e: ExtractionError) => e.timestamp > cutoffTime);
      
      if (recentErrors.length === 0) {
        this.errorLog.delete(key);
        cleanedCount++;
      } else if (recentErrors.length < errors.length) {
        this.errorLog.set(key, recentErrors);
      }
    }
    
    if (cleanedCount > 0) {
      log.info('Cleaned up old error logs', { 
        entriesRemoved: cleanedCount,
        remainingEntries: this.errorLog.size 
      });
    }
  }
  
  /**
   * Get recovery statistics
   */
  static getRecoveryStats(): {
    totalErrors: number;
    recoveredErrors: number;
    recoveryRate: number;
    errorsByType: Record<string, number>;
  } {
    let totalErrors = 0;
    let recoveredErrors = 0;
    const errorsByType: Record<string, number> = {};
    
    for (const errors of Array.from(this.errorLog.values())) {
      totalErrors += errors.length;
      recoveredErrors += errors.filter((e: ExtractionError) => e.recovered).length;
      
      for (const error of errors) {
        errorsByType[error.errorType] = (errorsByType[error.errorType] || 0) + 1;
      }
    }
    
    return {
      totalErrors,
      recoveredErrors,
      recoveryRate: totalErrors > 0 ? recoveredErrors / totalErrors : 0,
      errorsByType
    };
  }
}

// Schedule periodic cleanup
setInterval(() => {
  AIExtractionErrorRecovery.cleanupOldErrors();
}, 60 * 60 * 1000); // Run every hour

export default AIExtractionErrorRecovery;