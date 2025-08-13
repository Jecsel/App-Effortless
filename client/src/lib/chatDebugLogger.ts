// Frontend debug logger for chatbot behavior tracking
interface LogContext {
  component: string;
  action: string;
  data?: any;
  performance?: {
    startTime?: number;
    duration?: number;
  };
}

interface ConversationStateLog {
  currentObjectiveIndex: number;
  phase: string;
  objectiveStatus: Record<number, string>;
  refinementHistory: Record<number, string[]>;
}

class ChatDebugLogger {
  private isEnabled: boolean;
  private sessionId: string;
  private logs: LogContext[] = [];

  constructor() {
    this.isEnabled = process.env.NODE_ENV === 'development' || 
                    localStorage.getItem('chatbot-debug') === 'true';
    this.sessionId = Date.now().toString(36);
    
    if (this.isEnabled) {
      console.log('🔍 Chat Debug Logger initialized', { sessionId: this.sessionId });
    }
  }

  private formatLog(level: 'INFO' | 'ERROR' | 'WARN' | 'DEBUG', context: LogContext) {
    const logEntry = {
      level,
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      ...context
    };
    
    this.logs.push(logEntry);
    
    if (this.isEnabled) {
      const emoji = {
        INFO: '💬',
        ERROR: '❌',
        WARN: '⚠️',
        DEBUG: '🔧'
      }[level];
      
      console.group(`${emoji} CHAT_DEBUG[${context.component}] ${context.action}`);
      console.log('Context:', context);
      if (context.data) {
        console.log('Data:', context.data);
      }
      if (context.performance) {
        console.log('Performance:', context.performance);
      }
      console.groupEnd();
    }
  }

  // Chat sidebar lifecycle
  logSidebarInit(props: any) {
    this.formatLog('INFO', {
      component: 'ObjectivesChatSidebar',
      action: 'INIT',
      data: {
        shareToken: props.shareToken?.substring(0, 8) + '...',
        isOpen: props.isOpen,
        hasObjectives: props.currentObjectives?.length > 0,
        objectivesCount: props.currentObjectives?.length || 0
      }
    });
  }

  logSidebarToggle(isOpen: boolean) {
    this.formatLog('INFO', {
      component: 'ObjectivesChatSidebar',
      action: 'TOGGLE',
      data: { isOpen }
    });
  }

  // Conversation state tracking
  logStateTransition(fromState: ConversationStateLog | null, toState: ConversationStateLog) {
    this.formatLog('INFO', {
      component: 'ConversationState',
      action: 'TRANSITION',
      data: {
        from: fromState,
        to: toState,
        phaseChange: fromState?.phase !== toState.phase,
        objectiveChange: fromState?.currentObjectiveIndex !== toState.currentObjectiveIndex
      }
    });
  }

  // User interactions
  logQuickAction(action: any, conversationState: ConversationStateLog) {
    const startTime = performance.now();
    
    this.formatLog('INFO', {
      component: 'QuickActions',
      action: 'BUTTON_CLICK',
      data: {
        actionType: action.type,
        actionLabel: action.label,
        currentPhase: conversationState.phase,
        currentObjective: conversationState.currentObjectiveIndex
      },
      performance: { startTime }
    });
    
    return startTime;
  }

  logQuickActionComplete(startTime: number, success: boolean, response?: any) {
    const duration = performance.now() - startTime;
    
    this.formatLog(success ? 'INFO' : 'ERROR', {
      component: 'QuickActions',
      action: 'API_RESPONSE',
      data: {
        success,
        responseData: response ? {
          hasMessage: !!response.message,
          hasQuickActions: !!response.quickActions?.length,
          hasConversationState: !!response.conversationState,
          hasUpdatedObjectives: !!response.updatedObjectives
        } : null
      },
      performance: { duration }
    });
  }

  // Message handling
  logMessageSent(message: string, conversationState: ConversationStateLog) {
    const startTime = performance.now();
    
    this.formatLog('INFO', {
      component: 'MessageHandler',
      action: 'SEND_MESSAGE',
      data: {
        messageLength: message.length,
        currentPhase: conversationState.phase,
        currentObjective: conversationState.currentObjectiveIndex
      },
      performance: { startTime }
    });
    
    return startTime;
  }

  logMessageResponse(startTime: number, success: boolean, response?: any) {
    const duration = performance.now() - startTime;
    
    this.formatLog(success ? 'INFO' : 'ERROR', {
      component: 'MessageHandler',
      action: 'API_RESPONSE',
      data: {
        success,
        responseData: response ? {
          messageLength: response.message?.length || 0,
          suggestionsCount: response.suggestions?.length || 0,
          quotesCount: response.quotes?.length || 0,
          quickActionsCount: response.quickActions?.length || 0,
          hasStateUpdate: !!response.conversationState
        } : null
      },
      performance: { duration }
    });
  }

  // Error tracking
  logError(component: string, action: string, error: any, context?: any) {
    this.formatLog('ERROR', {
      component,
      action: 'ERROR',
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

  // API request tracking
  logApiRequest(endpoint: string, method: string, data: any) {
    const startTime = performance.now();
    
    this.formatLog('DEBUG', {
      component: 'ApiClient',
      action: 'REQUEST',
      data: {
        endpoint,
        method,
        requestData: {
          shareToken: data.shareToken?.substring(0, 8) + '...',
          hasMessage: !!data.message,
          hasCurrentObjectives: !!data.currentObjectives,
          hasWorkflowContext: !!data.workflowContext,
          hasConversationState: !!data.conversationState,
          messageLength: data.message?.length || 0
        }
      },
      performance: { startTime }
    });
    
    return startTime;
  }

  logApiResponse(startTime: number, endpoint: string, success: boolean, response?: any) {
    const duration = performance.now() - startTime;
    
    this.formatLog(success ? 'DEBUG' : 'ERROR', {
      component: 'ApiClient',
      action: 'RESPONSE',
      data: {
        endpoint,
        success,
        responseData: response
      },
      performance: { duration }
    });
  }

  // Performance tracking
  logPerformanceMetric(component: string, action: string, duration: number, metadata?: any) {
    this.formatLog('DEBUG', {
      component,
      action: 'PERFORMANCE',
      data: {
        originalAction: action,
        metadata
      },
      performance: { duration }
    });
  }

  // Get debug summary
  getDebugSummary() {
    return {
      sessionId: this.sessionId,
      totalLogs: this.logs.length,
      errorCount: this.logs.filter(log => log.level === 'ERROR').length,
      averageResponseTime: this.logs
        .filter(log => log.performance?.duration)
        .reduce((sum, log) => sum + (log.performance?.duration || 0), 0) / 
        this.logs.filter(log => log.performance?.duration).length,
      logs: this.logs
    };
  }

  // Export logs for analysis
  exportLogs() {
    const summary = this.getDebugSummary();
    const blob = new Blob([JSON.stringify(summary, null, 2)], { 
      type: 'application/json' 
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-debug-${this.sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Enable/disable debugging
  toggle(enabled: boolean) {
    this.isEnabled = enabled;
    localStorage.setItem('chatbot-debug', enabled.toString());
    console.log(`🔍 Chat Debug Logger ${enabled ? 'enabled' : 'disabled'}`);
  }
}

// Create singleton instance
export const chatDebugLogger = new ChatDebugLogger();

// Expose to window for manual debugging
if (typeof window !== 'undefined') {
  (window as any).chatDebugLogger = chatDebugLogger;
}