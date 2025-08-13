// Backend debug service for chat system tracking
import { performance } from 'perf_hooks';

interface ServerLogContext {
  component: string;
  action: string;
  requestId?: string;
  shareToken?: string;
  data?: any;
  performance?: {
    startTime?: number;
    duration?: number;
  };
}

class ChatDebugService {
  private isEnabled: boolean;
  private sessionId: string;
  private logs: ServerLogContext[] = [];

  constructor() {
    this.isEnabled = process.env.NODE_ENV === 'development' || 
                    process.env.CHAT_DEBUG === 'true';
    this.sessionId = Date.now().toString(36);
    
    if (this.isEnabled) {
      console.log('🔍 Server Chat Debug Service initialized', { sessionId: this.sessionId });
    }
  }

  private formatLog(level: 'INFO' | 'ERROR' | 'WARN' | 'DEBUG', context: ServerLogContext) {
    const logEntry = {
      level,
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      ...context
    };
    
    this.logs.push(logEntry);
    
    if (this.isEnabled) {
      const emoji = {
        INFO: '🚀',
        ERROR: '💥',
        WARN: '⚠️',
        DEBUG: '🔧'
      }[level];
      
      console.log(`${emoji} CHAT_SERVER[${context.component}] ${context.action}`, {
        requestId: context.requestId,
        shareToken: context.shareToken?.substring(0, 8) + '...',
        data: context.data,
        performance: context.performance
      });
    }
  }

  // Request lifecycle
  logRequestStart(requestId: string, endpoint: string, body: any) {
    const startTime = performance.now();
    
    this.formatLog('INFO', {
      component: 'ChatRoutes',
      action: 'REQUEST_START',
      requestId,
      shareToken: body.shareToken,
      data: {
        endpoint,
        requestData: {
          hasMessage: !!body.message,
          hasCurrentObjectives: !!body.currentObjectives,
          hasWorkflowContext: !!body.workflowContext,
          hasConversationState: !!body.conversationState,
          messageLength: body.message?.length || 0,
          objectivesCount: body.currentObjectives?.length || 0,
          conversationPhase: body.conversationState?.phase || 'unknown'
        }
      },
      performance: { startTime }
    });
    
    return startTime;
  }

  logRequestComplete(requestId: string, startTime: number, success: boolean, response?: any) {
    const duration = performance.now() - startTime;
    
    this.formatLog(success ? 'INFO' : 'ERROR', {
      component: 'ChatRoutes',
      action: 'REQUEST_COMPLETE',
      requestId,
      data: {
        success,
        responseData: response ? {
          messageLength: response.message?.length || 0,
          suggestionsCount: response.suggestions?.length || 0,
          quotesCount: response.quotes?.length || 0,
          quickActionsCount: response.quickActions?.length || 0,
          hasConversationState: !!response.conversationState,
          hasUpdatedObjectives: !!response.updatedObjectives
        } : null
      },
      performance: { duration }
    });
  }

  // Context building
  logContextBuilding(requestId: string, shareToken: string, submission: any) {
    this.formatLog('DEBUG', {
      component: 'ContextBuilder',
      action: 'BUILD_CONTEXT',
      requestId,
      shareToken,
      data: {
        submissionFound: !!submission,
        currentStep: submission?.currentStep,
        hasPersonalProfile: !!(submission?.fullName && submission?.email),
        hasBusinessCore: !!(submission?.industryType && submission?.businessDescription),
        hasOperationalInsights: !!(submission?.currentChallenges && submission?.goals12Months),
        hasCoreObjectives: !!submission?.coreObjectives?.length,
        contextKeys: submission ? Object.keys(submission).length : 0
      }
    });
  }

  // AI service interaction
  logAiRequestStart(requestId: string, shareToken: string, promptData: any) {
    const startTime = performance.now();
    
    this.formatLog('INFO', {
      component: 'ObjectivesChatService',
      action: 'AI_REQUEST_START',
      timestamp: new Date().toISOString(),
      requestId,
      shareToken,
      data: {
        promptType: promptData.conversationState ? 'structured' : 'general',
        conversationPhase: promptData.conversationState?.phase || 'none',
        currentObjectiveIndex: promptData.conversationState?.currentObjectiveIndex ?? -1,
        contextDataSize: JSON.stringify(promptData.context).length,
        messageLength: promptData.message?.length || 0
      },
      performance: { startTime }
    });
    
    return startTime;
  }

  logAiRequestComplete(requestId: string, startTime: number, success: boolean, response?: any) {
    const duration = performance.now() - startTime;
    
    this.formatLog(success ? 'INFO' : 'ERROR', {
      component: 'ObjectivesChatService',
      action: 'AI_REQUEST_COMPLETE',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        success,
        duration: `${duration.toFixed(2)}ms`,
        responseType: response ? typeof response : 'none',
        responseSize: response ? JSON.stringify(response).length : 0
      },
      performance: { duration }
    });
  }

  // Quick action processing
  logQuickActionStart(requestId: string, shareToken: string, action: any, conversationState: any) {
    const startTime = performance.now();
    
    this.formatLog('INFO', {
      component: 'QuickActionHandler',
      action: 'PROCESS_START',
      timestamp: new Date().toISOString(),
      requestId,
      shareToken,
      data: {
        actionType: action.type,
        actionLabel: action.label,
        currentPhase: conversationState?.phase || 'unknown',
        currentObjectiveIndex: conversationState?.currentObjectiveIndex ?? -1,
        hasPayload: !!action.payload
      },
      performance: { startTime }
    });
    
    return startTime;
  }

  logQuickActionComplete(requestId: string, startTime: number, success: boolean, result?: any) {
    const duration = performance.now() - startTime;
    
    this.formatLog(success ? 'INFO' : 'ERROR', {
      component: 'QuickActionHandler',
      action: 'PROCESS_COMPLETE',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        success,
        hasResult: !!result,
        resultType: result ? typeof result : 'none'
      },
      performance: { duration }
    });
  }

  // Conversation state management
  logStateTransition(requestId: string, fromState: any, toState: any) {
    this.formatLog('INFO', {
      component: 'ConversationStateManager',
      action: 'STATE_TRANSITION',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        from: fromState ? {
          phase: fromState.phase,
          objectiveIndex: fromState.currentObjectiveIndex,
          status: fromState.objectiveStatus
        } : null,
        to: toState ? {
          phase: toState.phase,
          objectiveIndex: toState.currentObjectiveIndex,
          status: toState.objectiveStatus
        } : null,
        phaseChanged: fromState?.phase !== toState?.phase,
        objectiveChanged: fromState?.currentObjectiveIndex !== toState?.currentObjectiveIndex
      }
    });
  }

  // Prompt construction
  logPromptConstruction(requestId: string, promptType: string, contextSize: number) {
    this.formatLog('DEBUG', {
      component: 'PromptBuilder',
      action: 'CONSTRUCT_PROMPT',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        promptType,
        contextSize,
        timestamp: new Date().toISOString()
      }
    });
  }

  // JSON parsing
  logJsonParsing(requestId: string, rawResponse: string, success: boolean, error?: any) {
    this.formatLog(success ? 'DEBUG' : 'ERROR', {
      component: 'ResponseParser',
      action: 'PARSE_JSON',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        success,
        responseLength: rawResponse.length,
        error: error ? {
          message: error.message,
          position: error.message.match(/position (\d+)/)?.[1]
        } : null
      }
    });
  }

  // Error tracking
  logError(component: string, action: string, requestId: string, error: any, context?: any) {
    this.formatLog('ERROR', {
      component,
      action: 'ERROR',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        originalAction: action,
        error: {
          message: error.message,
          stack: error.stack,
          name: error.name
        },
        context
      }
    });
  }

  // Database operations
  logDatabaseOperation(requestId: string, operation: string, table: string, success: boolean, duration?: number) {
    this.formatLog(success ? 'DEBUG' : 'ERROR', {
      component: 'DatabaseService',
      action: 'DB_OPERATION',
      timestamp: new Date().toISOString(),
      requestId,
      data: {
        operation,
        table,
        success
      },
      performance: duration ? { duration } : undefined
    });
  }

  // Get debug summary
  getDebugSummary() {
    const now = performance.now();
    const errorLogs = this.logs.filter(log => log.level === 'ERROR');
    const performanceLogs = this.logs.filter(log => log.performance?.duration);
    
    return {
      sessionId: this.sessionId,
      uptime: now,
      totalLogs: this.logs.length,
      errorCount: errorLogs.length,
      averageResponseTime: performanceLogs.length > 0 
        ? performanceLogs.reduce((sum, log) => sum + (log.performance?.duration || 0), 0) / performanceLogs.length
        : 0,
      recentErrors: errorLogs.slice(-5),
      slowestRequests: performanceLogs
        .sort((a, b) => (b.performance?.duration || 0) - (a.performance?.duration || 0))
        .slice(0, 5),
      requestsByComponent: this.logs.reduce((acc, log) => {
        acc[log.component] = (acc[log.component] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    };
  }

  // Export logs
  exportLogs() {
    return {
      summary: this.getDebugSummary(),
      logs: this.logs
    };
  }

  // Enable/disable debugging
  toggle(enabled: boolean) {
    this.isEnabled = enabled;
    console.log(`🔍 Server Chat Debug Service ${enabled ? 'enabled' : 'disabled'}`);
  }
}

// Create singleton instance
export const serverChatDebugService = new ChatDebugService();