// Context-aware AI chatbot sidebar for Step 4: Core Role Objectives
import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  MessageSquare, 
  Send, 
  X, 
  ChevronRight, 
  ChevronLeft,
  Sparkles,
  Quote,
  Target,
  Lightbulb,
  CheckCircle,
  Clock,
  Loader2
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { cn } from '@/lib/utils';
import { chatDebugLogger } from '@/lib/chatDebugLogger';

interface ConversationState {
  currentObjectiveIndex: number; // 0, 1, 2 for the three objectives
  phase: 'welcome' | 'reviewing' | 'refining' | 'confirming' | 'completed';
  objectiveStatus: {
    [key: number]: 'not_started' | 'in_progress' | 'completed';
  };
  refinementHistory: {
    [key: number]: string[]; // Track refinement attempts per objective
  };
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: ObjectiveSuggestion[];
  quotes?: TranscriptQuote[];
  transcriptQuotes?: TranscriptQuote[];
  smartValidation?: SMARTValidation;
  quickActions?: QuickAction[];
  conversationState?: ConversationState;
}

interface SMARTValidation {
  specific: boolean;
  measurable: boolean;
  achievable: boolean;
  relevant: boolean;
  timebound: boolean;
  score: number;
  suggestions: string[];
}

interface QuickAction {
  type: 'add_objective' | 'refine_objective' | 'validate_smart' | 'apply_suggestion' | 'approve_objective' | 'next_objective' | 'complete_flow' | 'start_review';
  label: string;
  payload: any;
  confidence?: number;
}

interface ObjectiveSuggestion {
  id: string;
  text: string;
  reasoning: string;
  priority: 'high' | 'medium' | 'low';
  smartAnalysis: {
    specific: boolean;
    measurable: boolean;
    achievable: boolean;
    relevant: boolean;
    timebound: boolean;
  };
}

interface TranscriptQuote {
  id: string;
  text: string;
  speaker: string;
  timestamp: string;
  relevance: 'high' | 'medium' | 'low';
  context?: string;
  confidence?: number;
}

interface ObjectivesChatSidebarProps {
  shareToken: string;
  currentObjectives: any[];
  workflowContext: {
    personalProfile?: any;
    businessCore?: any;
    operationalInsights?: any;
    transcript?: string;
  };
  isOpen: boolean;
  onToggle: () => void;
  onObjectiveUpdate: (objectives: any[]) => void;
}

export function ObjectivesChatSidebar({
  shareToken,
  currentObjectives,
  workflowContext,
  isOpen,
  onToggle,
  onObjectiveUpdate
}: ObjectivesChatSidebarProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  
  // Conversation state management
  const [conversationState, setConversationState] = useState<ConversationState>({
    currentObjectiveIndex: 0,
    phase: 'welcome',
    objectiveStatus: { 0: 'not_started', 1: 'not_started', 2: 'not_started' },
    refinementHistory: { 0: [], 1: [], 2: [] }
  });

  // Helper function to extract objective text
  const getObjectiveText = (objective: any): string => {
    if (!objective) return '';
    if (typeof objective === 'string') return objective;
    if (objective.objective) return objective.objective;
    if (objective.text) return objective.text;
    return '';
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Initialize conversation with welcome message
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      initializeConversation();
    }
  }, [isOpen]);

  const initializeConversation = () => {
    // Debug: Log sidebar initialization
    chatDebugLogger.logSidebarInit({
      shareToken,
      isOpen,
      currentObjectives,
      workflowContext
    });
    
    const hasObjectives = currentObjectives.length > 0;
    const welcomeContent = hasObjectives 
      ? `Hey! I can see you've got ${currentObjectives.length} objectives already set up. Let's work through each one to make sure they're exactly what you need.

Here's what we'll do:
1️⃣ Review objective 1: "${getObjectiveText(currentObjectives[0])}"
2️⃣ Then move to objective 2: "${getObjectiveText(currentObjectives[1]) || 'To be refined'}"
3️⃣ Finally tackle objective 3: "${getObjectiveText(currentObjectives[2]) || 'To be refined'}"

I'll help you refine each one until you're totally happy with it. Ready to start with the first one?`
      : `Hey there! I'm here to help you create 3 solid work objectives that actually make sense for your situation.

I've looked at what you shared about your ${workflowContext.businessCore?.industryType || 'business'} and the challenges you're dealing with.

${workflowContext.transcript ? "Plus I've got your meeting notes to pull insights from." : ""}

Let's create your objectives one by one, making sure each one is clear, doable, and actually helpful. Ready to start?`;

    const initialState: ConversationState = {
      currentObjectiveIndex: 0,
      phase: hasObjectives ? 'reviewing' : 'welcome',
      objectiveStatus: { 0: 'not_started', 1: 'not_started', 2: 'not_started' },
      refinementHistory: { 0: [], 1: [], 2: [] }
    };

    setConversationState(initialState);

    const welcomeMessage: Message = {
      id: 'welcome',
      role: 'assistant',
      content: welcomeContent,
      timestamp: new Date(),
      conversationState: initialState,
      quickActions: hasObjectives ? [
        { type: 'start_review', label: 'Yes, let\'s start!', payload: {} }
      ] : [
        { type: 'start_review', label: 'I\'m ready!', payload: {} }
      ]
    };
    setMessages([welcomeMessage]);
  };

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      // Debug: Log message sending
      const startTime = chatDebugLogger.logMessageSent(message, conversationState);
      
      const requestData = {
        shareToken,
        message,
        currentObjectives,
        workflowContext,
        conversationState
      };
      
      // Debug: Log API request
      const apiStartTime = chatDebugLogger.logApiRequest('/api/chat/objectives', 'POST', requestData);
      
      try {
        const response = await apiRequest('/api/chat/objectives', {
          method: 'POST',
          data: requestData
        });
        
        // Debug: Log successful API response
        chatDebugLogger.logApiResponse(apiStartTime, '/api/chat/objectives', true, response);
        chatDebugLogger.logMessageResponse(startTime, true, response);
        
        return response;
      } catch (error) {
        // Debug: Log API error
        chatDebugLogger.logApiResponse(apiStartTime, '/api/chat/objectives', false, error);
        chatDebugLogger.logMessageResponse(startTime, false);
        chatDebugLogger.logError('MessageHandler', 'SEND_MESSAGE', error, { message, conversationState });
        throw error;
      }
    },
    onSuccess: (data) => {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: data.message,
        timestamp: new Date(),
        suggestions: data.suggestions,
        quotes: data.quotes,
        transcriptQuotes: data.transcriptQuotes || data.quotes,
        smartValidation: data.smartValidation,
        quickActions: data.quickActions,
        conversationState: data.conversationState
      };
      setMessages(prev => [...prev, assistantMessage]);
      
      // Update local conversation state if provided
      if (data.conversationState) {
        // Debug: Log state transition
        chatDebugLogger.logStateTransition(conversationState, data.conversationState);
        setConversationState(data.conversationState);
      }
      
      // Update objectives if they were refined
      if (data.updatedObjectives) {
        onObjectiveUpdate(data.updatedObjectives);
      }
    },
    onError: (error) => {
      // Debug: Log message mutation error
      chatDebugLogger.logError('MessageMutation', 'MUTATION_ERROR', error, { conversationState });
      console.error('Failed to send message:', error);
      setIsLoading(false);
    }
  });

  // Quick action mutation
  const quickActionMutation = useMutation({
    mutationFn: async (action: QuickAction) => {
      // Debug: Log quick action start
      const startTime = chatDebugLogger.logQuickAction(action, conversationState);
      
      const requestData = {
        shareToken,
        action,
        currentObjectives,
        conversationState,
        workflowContext
      };
      
      // Debug: Log API request
      const apiStartTime = chatDebugLogger.logApiRequest('/api/chat/objectives/action', 'POST', requestData);
      
      try {
        const response = await apiRequest('/api/chat/objectives/action', {
          method: 'POST',
          data: requestData
        });
        
        // Debug: Log successful response
        chatDebugLogger.logApiResponse(apiStartTime, '/api/chat/objectives/action', true, response);
        chatDebugLogger.logQuickActionComplete(startTime, true, response);
        
        return response;
      } catch (error) {
        // Debug: Log error
        chatDebugLogger.logApiResponse(apiStartTime, '/api/chat/objectives/action', false, error);
        chatDebugLogger.logQuickActionComplete(startTime, false);
        chatDebugLogger.logError('QuickActionHandler', 'PROCESS_ACTION', error, { action, conversationState });
        throw error;
      }
    },
    onSuccess: (data, action) => {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: data.message,
        timestamp: new Date(),
        quickActions: data.quickActions,
        conversationState: data.conversationState
      };
      
      setMessages(prev => [...prev, assistantMessage]);
      
      // Update local conversation state
      if (data.conversationState) {
        // Debug: Log state transition from quick action
        chatDebugLogger.logStateTransition(conversationState, data.conversationState);
        setConversationState(data.conversationState);
      }
      
      // Update objectives if modified
      if (data.updatedObjectives) {
        onObjectiveUpdate(data.updatedObjectives);
      }
    },
    onError: (error) => {
      // Debug: Log quick action mutation error
      chatDebugLogger.logError('QuickActionMutation', 'MUTATION_ERROR', error, { conversationState });
      console.error('Failed to process quick action:', error);
      setIsLoading(false);
    },
    onSettled: () => {
      setIsLoading(false);
    }
  });

  // Handle quick action clicks
  const handleQuickAction = (action: QuickAction) => {
    setIsLoading(true);
    quickActionMutation.mutate(action);
  };

  // Handle regular message sending
  const handleSendMessage = () => {
    if (!inputValue.trim() || isLoading) return;
    
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);
    
    sendMessageMutation.mutate(inputValue.trim());
    setInputValue('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const applySuggestion = (suggestion: ObjectiveSuggestion) => {
    const newObjective = {
      id: suggestion.id,
      text: suggestion.text,
      priority: suggestion.priority,
      smartAnalysis: suggestion.smartAnalysis,
      aiGenerated: true,
      timestamp: new Date()
    };

    const updatedObjectives = [...currentObjectives, newObjective];
    onObjectiveUpdate(updatedObjectives);

    // Add confirmation message
    const confirmationMessage: Message = {
      id: Date.now().toString(),
      role: 'assistant',
      content: `Great! I've added "${suggestion.text}" to your objectives. ${suggestion.reasoning}`,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, confirmationMessage]);
  };

  // Additional helper to format timestamps
  const formatTimestamp = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Legacy quick action handler (for fallback)
  const handleLegacyQuickAction = (action: QuickAction) => {
    setIsLoading(true);
    
    try {
      // Handle specific action types
      switch (action.type) {
        case 'add_objective':
          const newObjective = {
            id: `quick-${Date.now()}`,
            text: action.payload,
            priority: 'medium' as const,
            smartAnalysis: {
              specific: true,
              measurable: false,
              achievable: true,
              relevant: true,
              timebound: false
            },
            aiGenerated: true,
          timestamp: new Date()
        };
        const updatedObjectives = [...currentObjectives, newObjective];
        onObjectiveUpdate(updatedObjectives);
        
        // Add confirmation message
        const confirmationMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: `Perfect! I've added "${action.payload}" to your objectives. This was generated based on our conversation context.`,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, confirmationMessage]);
        break;
        
      case 'validate_smart':
        // Trigger SMART validation for current objectives
        const validationMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',  
          content: 'Let me analyze your current objectives against SMART criteria...',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, validationMessage]);
        
        // Simulate SMART analysis result
        setTimeout(() => {
          const smartAnalysis = validateCurrentObjectives();
          const smartMessage: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content: 'Here\'s your SMART analysis:',
            timestamp: new Date(),
            smartValidation: smartAnalysis
          };
          setMessages(prev => [...prev, smartMessage]);
        }, 1000);
        break;
        
        default:
          console.log('Quick action not implemented:', action.type);
      }
    } catch (error) {
      console.error('Legacy quick action failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const validateCurrentObjectives = () => {
    const objectives = currentObjectives.map(obj => 
      typeof obj === 'string' ? obj : obj.text || obj.objective || ''
    );
    
    const validations = objectives.map(obj => {
      const text = obj.toLowerCase();
      return {
        specific: /\b(reduce|increase|improve|implement|create|develop)\b/.test(text) && text.length > 15,
        measurable: /\d+|%|percent|by\s+\d|metric|measure/.test(text),
        achievable: !/impossible|unrealistic|never/.test(text) && text.length < 200,
        relevant: true,
        timebound: /\b(by|within|daily|weekly|monthly|quarterly|annual)\b/.test(text)
      };
    });
    
    const avgScore = validations.reduce((sum, v) => {
      const score = Object.values(v).filter(Boolean).length / 5;
      return sum + score;
    }, 0) / Math.max(validations.length, 1);
    
    const allCriteria = validations.reduce((acc, v) => {
      Object.keys(v).forEach(key => {
        const typedKey = key as keyof typeof v;
        acc[typedKey] = acc[typedKey] && v[typedKey];
      });
      return acc;
    }, { specific: true, measurable: true, achievable: true, relevant: true, timebound: true });
    
    const suggestions = [];
    if (!allCriteria.specific) suggestions.push("Make objectives more specific with clear action words");
    if (!allCriteria.measurable) suggestions.push("Add measurable metrics or percentages");  
    if (!allCriteria.timebound) suggestions.push("Include timeframes like 'weekly' or 'by month end'");
    
    return {
      specific: allCriteria.specific,
      measurable: allCriteria.measurable,
      achievable: allCriteria.achievable,
      relevant: allCriteria.relevant,
      timebound: allCriteria.timebound,
      score: avgScore,
      suggestions
    };
  };

  const formatMessage = (content: string) => {
    // Enhanced formatting for better readability with 4+ line support
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/•/g, '•')
      .split('\n')
      .map((line, i) => (
        <div key={i} className={cn(
          "leading-6 min-h-[1.5rem]", 
          line.startsWith('•') ? 'ml-4' : '',
          line.startsWith('1️⃣') || line.startsWith('2️⃣') || line.startsWith('3️⃣') ? 'font-medium text-blue-800' : ''
        )}>
          <span dangerouslySetInnerHTML={{ __html: line || '<br>' }} />
        </div>
      ));
  };

  return (
    <div className={cn(
      "fixed top-2.5 right-0 h-[calc(100vh-10px)] bg-white border-l shadow-xl transition-all duration-300 z-50 flex flex-col",
      isOpen ? "w-96 lg:w-[420px]" : "w-0 overflow-hidden"
    )}>
      {/* Header */}
      <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1 bg-blue-100 rounded-lg">
              <MessageSquare className="w-4 h-4 text-blue-700" />
            </div>
            <div>
              <h3 className="font-semibold text-blue-900">Objectives Coach</h3>
              <p className="text-xs text-blue-600">AI-Powered Guidance</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onToggle} className="hover:bg-blue-100">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        
        {/* Progress Indicator */}
        {conversationState.phase !== 'welcome' && (
          <div className="bg-white/70 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between text-sm font-medium text-gray-800">
              <span>Progress: Objective {conversationState.currentObjectiveIndex + 1} of 3</span>
              {conversationState.phase === 'completed' && (
                <div className="flex items-center gap-1 text-green-600">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-xs">Complete</span>
                </div>
              )}
            </div>
            
            {/* Objective Status Indicators */}
            <div className="flex gap-2">
              {[0, 1, 2].map(index => (
                <div key={index} className="flex-1 space-y-1">
                  <div
                    className={cn(
                      "h-2 rounded-full transition-colors",
                      conversationState.objectiveStatus[index] === 'completed' 
                        ? "bg-green-500" 
                        : conversationState.objectiveStatus[index] === 'in_progress'
                        ? "bg-blue-500"
                        : "bg-gray-200"
                    )}
                  />
                  <div className="text-xs text-center font-medium">
                    <span className={
                      conversationState.currentObjectiveIndex === index 
                        ? "text-blue-700" 
                        : conversationState.objectiveStatus[index] === 'completed'
                        ? "text-green-600"
                        : "text-gray-500"
                    }>
                      #{index + 1}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Context Summary */}
      <div className="p-4 bg-gradient-to-r from-gray-50 to-blue-50 border-b flex-shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1 bg-blue-100 rounded">
            <Sparkles className="w-3 h-3 text-blue-600" />
          </div>
          <span className="font-semibold text-sm text-gray-800">Context Available</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {workflowContext.personalProfile && (
            <div className="flex items-center gap-1 text-green-700">
              <CheckCircle className="w-3 h-3" />
              <span>Personal Profile</span>
            </div>
          )}
          {workflowContext.businessCore && (
            <div className="flex items-center gap-1 text-green-700">
              <CheckCircle className="w-3 h-3" />
              <span>Business Overview</span>
            </div>
          )}
          {workflowContext.operationalInsights && (
            <div className="flex items-center gap-1 text-green-700">
              <CheckCircle className="w-3 h-3" />
              <span>Challenges & Goals</span>
            </div>
          )}
          {workflowContext.transcript && (
            <div className="flex items-center gap-1 text-green-700">
              <CheckCircle className="w-3 h-3" />
              <span>Meeting Transcript</span>
            </div>
          )}
          <div className="flex items-center gap-1 text-blue-700 col-span-2">
            <Target className="w-3 h-3" />
            <span>{currentObjectives.length} Current Objectives</span>
          </div>
        </div>
      </div>

      {/* Messages - Enhanced Conversation Box */}
      <div className="flex-1 min-h-0 bg-gradient-to-b from-gray-50/30 to-blue-50/30">
        <ScrollArea className="h-full">
          <div className="p-4 space-y-6">
          {messages.map((message) => (
            <div key={message.id} className={cn(
              "flex gap-3",
              message.role === 'user' ? "justify-end" : "justify-start"
            )}>
              <div className={cn(
                "max-w-[90%] rounded-xl p-4 text-sm shadow-md border-2",
                message.role === 'user'
                  ? "bg-blue-600 text-white rounded-br-md border-blue-700"
                  : "bg-white text-gray-900 border-blue-200 rounded-bl-md shadow-lg"
              )}>
                <div className="space-y-3 leading-relaxed">
                  <div className="whitespace-pre-wrap break-words max-h-none">
                    {formatMessage(message.content)}
                  </div>
                  
                  {/* Phase 2: Transcript Quotes */}
                  {message.transcriptQuotes && message.transcriptQuotes.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <Separator />
                      <div className="flex items-center gap-1 text-xs font-medium text-gray-600">
                        <Quote className="w-3 h-3" />
                        Meeting Insights:
                      </div>
                      {message.transcriptQuotes.map((quote) => (
                        <div key={quote.id} className="bg-blue-50 rounded border-l-2 border-blue-200 p-2">
                          <div className="text-sm text-gray-800 mb-1">
                            "{quote.text}"
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-600">
                              {quote.speaker} • {quote.timestamp}
                            </span>
                            <Badge variant={
                              quote.relevance === 'high' ? 'default' : 
                              quote.relevance === 'medium' ? 'secondary' : 'outline'
                            } className="text-xs">
                              {quote.relevance} relevance
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* Phase 3: SMART Validation */}
                  {message.smartValidation && (
                    <div className="mt-3 space-y-2">
                      <Separator />
                      <div className="flex items-center gap-1 text-xs font-medium text-gray-600">
                        <Target className="w-3 h-3" />
                        SMART Analysis ({Math.round(message.smartValidation.score * 100)}% score):
                      </div>
                      <div className="bg-yellow-50 rounded border p-2">
                        <div className="grid grid-cols-5 gap-1 mb-2">
                          {Object.entries({
                            S: message.smartValidation.specific,
                            M: message.smartValidation.measurable,
                            A: message.smartValidation.achievable,
                            R: message.smartValidation.relevant,
                            T: message.smartValidation.timebound
                          }).map(([key, value]) => (
                            <Badge
                              key={key}
                              variant={value ? "default" : "outline"}
                              className="text-xs justify-center"
                            >
                              {key} {value && '✓'}
                            </Badge>
                          ))}
                        </div>
                        {message.smartValidation.suggestions.length > 0 && (
                          <div className="text-xs text-gray-600">
                            <div className="font-medium mb-1">Improvements:</div>
                            {message.smartValidation.suggestions.map((suggestion, i) => (
                              <div key={i} className="text-xs">• {suggestion}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {/* Suggestions */}
                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <Separator />
                      <div className="text-xs font-medium text-gray-600">
                        Suggested Objectives:
                      </div>
                      {message.suggestions.map((suggestion) => (
                        <div key={suggestion.id} className="bg-white rounded border p-2">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex-1">
                              <div className="text-sm font-medium text-gray-900">
                                {suggestion.text}
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                {suggestion.reasoning}
                              </div>
                            </div>
                            <Badge variant={
                              suggestion.priority === 'high' ? 'destructive' :
                              suggestion.priority === 'medium' ? 'default' : 'secondary'
                            } className="text-xs">
                              {suggestion.priority}
                            </Badge>
                          </div>
                          
                          {/* SMART Analysis */}
                          <div className="flex items-center gap-1 mb-2">
                            {Object.entries(suggestion.smartAnalysis).map(([key, value]) => (
                              <Badge
                                key={key}
                                variant={value ? "default" : "outline"}
                                className="text-xs px-1"
                              >
                                {key.charAt(0).toUpperCase()}
                                {value && <CheckCircle className="w-2 h-2 ml-1" />}
                              </Badge>
                            ))}
                          </div>
                          
                          <Button
                            size="sm"
                            className="w-full text-xs"
                            onClick={() => applySuggestion(suggestion)}
                          >
                            <Target className="w-3 h-3 mr-1" />
                            Add This Objective
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Phase 3: Quick Actions */}
                  {message.quickActions && message.quickActions.length > 0 && (
                    <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                      <div className="flex items-center gap-2 text-sm font-semibold text-blue-800 mb-3">
                        <div className="p-1 bg-blue-100 rounded">
                          <Lightbulb className="w-3 h-3 text-blue-600" />
                        </div>
                        Quick Actions:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {message.quickActions.map((action, index) => (
                          <Button
                            key={index}
                            size="sm"
                            variant="outline" 
                            className={cn(
                              "text-xs h-8 px-3 font-medium transition-all hover:scale-105",
                              action.type === 'approve_objective' 
                                ? "border-green-300 hover:bg-green-50 text-green-700 hover:border-green-400"
                                : action.type === 'refine_objective'
                                ? "border-blue-300 hover:bg-blue-50 text-blue-700 hover:border-blue-400"
                                : action.type === 'complete_flow'
                                ? "border-purple-300 hover:bg-purple-50 text-purple-700 hover:border-purple-400"
                                : "border-gray-300 hover:bg-gray-50 hover:border-gray-400"
                            )}
                            onClick={() => handleQuickAction(action)}
                            disabled={isLoading}
                          >
                            {action.type === 'add_objective' && <Target className="w-3 h-3 mr-1" />}
                            {action.type === 'refine_objective' && <ChevronLeft className="w-3 h-3 mr-1" />}
                            {action.type === 'validate_smart' && <Clock className="w-3 h-3 mr-1" />}
                            {action.type === 'approve_objective' && <CheckCircle className="w-3 h-3 mr-1" />}
                            {action.type === 'complete_flow' && <ChevronRight className="w-3 h-3 mr-1" />}
                            {action.label}
                            {action.confidence && (
                              <Badge variant="secondary" className="ml-1 text-xs px-1.5 bg-white">
                                {Math.round(action.confidence * 100)}%
                              </Badge>
                            )}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Transcript Quotes */}
                  {message.quotes && message.quotes.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <Separator />
                      <div className="text-xs font-medium text-gray-600">
                        From Your Meeting:
                      </div>
                      {message.quotes.map((quote) => (
                        <div key={quote.id} className="bg-blue-50 rounded border p-2">
                          <div className="flex items-start gap-2">
                            <Quote className="w-3 h-3 text-blue-600 mt-0.5 flex-shrink-0" />
                            <div className="flex-1">
                              <div className="text-sm italic text-gray-700">
                                "{quote.text}"
                              </div>
                              <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                                <span>{quote.speaker}</span>
                                <span>•</span>
                                <span>{quote.timestamp}</span>
                              </div>
                              <div className="text-xs text-blue-600 mt-1">
                                {quote.relevance}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-lg p-3 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                  <span className="text-gray-500 ml-2">Analyzing context...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      </div>

      {/* Input */}
      <div className="p-4 border-t bg-gradient-to-r from-gray-50 to-blue-50 border-t-2 border-blue-200 flex-shrink-0">
        <div className="space-y-3">
          <div className="flex gap-3 items-end">
            <textarea
              placeholder="Ask about your objectives or request refinements..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
              disabled={isLoading}
              rows={4}
              className="flex-1 border-2 border-blue-100 focus:border-blue-300 rounded-lg py-2 px-3 resize-none leading-5 text-sm"
            />
            <Button 
              onClick={handleSendMessage} 
              disabled={isLoading || !inputValue.trim()}
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 px-3 py-2"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
          
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>💡 I'll help you refine each objective step-by-step</span>
            <span className="text-blue-600">Ctrl+Enter to send</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Toggle button for when sidebar is closed
export function ObjectivesChatToggle({ onToggle, hasContext }: { onToggle: () => void; hasContext: boolean }) {
  return (
    <Button
      onClick={onToggle}
      className="fixed top-20 right-4 z-40 shadow-lg text-xs lg:text-sm px-2 lg:px-3"
      size="sm"
    >
      <MessageSquare className="w-4 h-4 mr-2" />
      Objectives Coach
      {hasContext && (
        <Badge variant="secondary" className="ml-2 text-xs">
          AI
        </Badge>
      )}
    </Button>
  );
}