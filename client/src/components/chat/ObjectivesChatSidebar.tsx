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
  Clock
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: ObjectiveSuggestion[];
  quotes?: TranscriptQuote[];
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
  relevance: string;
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
    const welcomeMessage: Message = {
      id: 'welcome',
      role: 'assistant',
      content: `Hey! I'm here to help you create solid role objectives that really fit your situation. 

I've got context from your earlier responses about ${workflowContext.personalProfile?.name || 'you'}, your ${workflowContext.businessCore?.industryType || 'business'}, and the challenges you're facing.

${workflowContext.transcript ? "Plus I've analyzed your meeting transcript for extra insights." : ""}

What would you like to work on first? I can help you:
• Create new objectives based on your business needs
• Refine existing objectives to be more SMART
• Prioritize objectives based on your current challenges
• Make sure objectives align with your industry and goals`,
      timestamp: new Date()
    };
    setMessages([welcomeMessage]);
  };

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest('/api/chat/objectives', {
        method: 'POST',
        data: {
          shareToken,
          message,
          currentObjectives,
          workflowContext
        }
      });
      return response;
    },
    onSuccess: (data) => {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: data.message,
        timestamp: new Date(),
        suggestions: data.suggestions,
        quotes: data.quotes
      };
      setMessages(prev => [...prev, assistantMessage]);
      setIsLoading(false);
    },
    onError: (error) => {
      console.error('Chat error:', error);
      setIsLoading(false);
    }
  });

  const handleSend = () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);
    sendMessageMutation.mutate(inputValue);
    setInputValue('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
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

  const formatMessage = (content: string) => {
    // Simple formatting for better readability
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/•/g, '•')
      .split('\n')
      .map((line, i) => (
        <div key={i} className={line.startsWith('•') ? 'ml-4' : ''}>
          <span dangerouslySetInnerHTML={{ __html: line || '<br>' }} />
        </div>
      ));
  };

  return (
    <div className={cn(
      "fixed top-0 right-0 h-full bg-white border-l shadow-lg transition-all duration-300 z-50",
      isOpen ? "w-96" : "w-0 overflow-hidden"
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-blue-50">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-blue-600" />
          <h3 className="font-medium text-blue-900">Objectives Coach</h3>
          <Badge variant="secondary" className="text-xs">
            Context-Aware
          </Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={onToggle}>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Context Summary */}
      <div className="p-3 bg-gray-50 text-xs text-gray-600 border-b">
        <div className="flex items-center gap-1 mb-1">
          <Sparkles className="w-3 h-3" />
          <span className="font-medium">Context Available:</span>
        </div>
        <div className="space-y-1">
          {workflowContext.personalProfile && (
            <div>• Personal profile & preferences</div>
          )}
          {workflowContext.businessCore && (
            <div>• Business overview & industry context</div>
          )}
          {workflowContext.operationalInsights && (
            <div>• Current challenges & goals</div>
          )}
          {workflowContext.transcript && (
            <div>• Meeting transcript analysis</div>
          )}
          <div>• {currentObjectives.length} current objectives</div>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 h-[calc(100vh-200px)]">
        <div className="p-4 space-y-4">
          {messages.map((message) => (
            <div key={message.id} className={cn(
              "flex gap-2",
              message.role === 'user' ? "justify-end" : "justify-start"
            )}>
              <div className={cn(
                "max-w-[85%] rounded-lg p-3 text-sm",
                message.role === 'user'
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-900"
              )}>
                <div className="space-y-2">
                  {formatMessage(message.content)}
                  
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

      {/* Input */}
      <div className="p-4 border-t bg-white">
        <div className="flex gap-2">
          <Input
            placeholder="Ask about your objectives..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isLoading}
            className="flex-1"
          />
          <Button 
            onClick={handleSend} 
            disabled={isLoading || !inputValue.trim()}
            size="sm"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <div className="text-xs text-gray-500 mt-2">
          Press Enter to send • Shift+Enter for new line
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
      className="fixed top-20 right-4 z-40 shadow-lg"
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