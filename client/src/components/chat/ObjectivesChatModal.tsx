import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  X, MessageSquare, Sparkles, Send, Loader2, Target, CheckCircle, 
  ChevronRight, ChevronLeft, Clock, Lightbulb, Quote, User, Bot
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ObjectivesChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareToken: string;
  currentObjectives: any[];
  workflowContext?: {
    personalProfile?: any;
    businessCore?: any; 
    operationalInsights?: any;
    transcript?: string;
  };
  onObjectiveUpdate?: (objectives: any[]) => void;
}

export function ObjectivesChatModal({
  isOpen,
  onClose,
  shareToken,
  currentObjectives,
  workflowContext = {},
  onObjectiveUpdate
}: ObjectivesChatModalProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationState, setConversationState] = useState({
    phase: 'welcome',
    currentObjectiveIndex: 0,
    objectiveStatus: ['pending', 'pending', 'pending'] as Array<'pending' | 'in_progress' | 'completed'>
  });
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      // Initialize with welcome message
      setMessages([{
        id: '1',
        role: 'assistant',
        content: "👋 Hi there! I'm your AI Objectives Coach. I'll help you create clear, actionable objectives for this role.\n\nI can see you have context from the previous steps - this helps me give you much better suggestions!\n\nLet's start: What's the main challenge or goal this person should focus on?",
        timestamp: new Date().toISOString(),
        contextAvailable: true
      }]);
    }
  }, [isOpen, messages.length]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      // API call to chat service would go here
      // For now, simulate AI response
      setTimeout(() => {
        const aiResponse = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: "That's a great point! Based on your input and the context I have from the previous steps, here are some specific objective suggestions...",
          timestamp: new Date().toISOString(),
          suggestions: [
            {
              title: "Streamline client onboarding process",
              description: "Reduce new client setup time by implementing automated workflows",
              type: 'smart',
              confidence: 85
            }
          ],
          quickActions: [
            { type: 'add_objective', label: 'Add This Objective', confidence: 85 }
          ]
        };
        
        setMessages(prev => [...prev, aiResponse]);
        setIsLoading(false);
      }, 2000);
    } catch (error) {
      console.error('Chat error:', error);
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-full h-[90vh] max-h-[90vh] p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500 rounded-xl shadow-sm">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-blue-900">AI Objectives Coach</DialogTitle>
                <p className="text-sm text-blue-700 font-medium">Step-by-Step Objective Creation</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="hover:bg-blue-100">
              <X className="w-5 h-5" />
            </Button>
          </div>
          
          {/* Context Status */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3">
            {workflowContext.personalProfile && (
              <div className="flex items-center gap-1 text-green-700 text-xs">
                <CheckCircle className="w-3 h-3" />
                <span>Personal Profile</span>
              </div>
            )}
            {workflowContext.businessCore && (
              <div className="flex items-center gap-1 text-green-700 text-xs">
                <CheckCircle className="w-3 h-3" />
                <span>Business Core</span>
              </div>
            )}
            {workflowContext.operationalInsights && (
              <div className="flex items-center gap-1 text-green-700 text-xs">
                <CheckCircle className="w-3 h-3" />
                <span>Operations</span>
              </div>
            )}
            {workflowContext.transcript && (
              <div className="flex items-center gap-1 text-green-700 text-xs">
                <CheckCircle className="w-3 h-3" />
                <span>Transcript</span>
              </div>
            )}
          </div>
        </DialogHeader>

        {/* Messages Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 px-6 py-4">
            <div className="space-y-6">
              {messages.map((message) => (
                <div key={message.id} className={cn(
                  "flex gap-3",
                  message.role === 'user' ? "justify-end" : "justify-start"
                )}>
                  {message.role === 'assistant' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                  )}
                  
                  <div className={cn(
                    "max-w-[80%] rounded-2xl px-4 py-3",
                    message.role === 'user' 
                      ? "bg-blue-600 text-white ml-auto" 
                      : "bg-gray-100 text-gray-900"
                  )}>
                    <div className="text-sm whitespace-pre-wrap">
                      {message.content}
                    </div>
                    
                    {/* AI Suggestions */}
                    {message.suggestions && (
                      <div className="mt-4 space-y-2">
                        {message.suggestions.map((suggestion: any, index: number) => (
                          <div key={index} className="bg-white rounded-lg border p-3">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h4 className="font-semibold text-gray-900">{suggestion.title}</h4>
                                <p className="text-sm text-gray-600 mt-1">{suggestion.description}</p>
                              </div>
                              <Badge variant="secondary" className="text-xs">
                                {Math.round(suggestion.confidence)}% match
                              </Badge>
                            </div>
                            <Button size="sm" className="mt-3 w-full">
                              <Target className="w-3 h-3 mr-2" />
                              Add This Objective
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* Quick Actions */}
                    {message.quickActions && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {message.quickActions.map((action: any, index: number) => (
                          <Button key={index} size="sm" variant="outline" className="text-xs">
                            {action.label}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {message.role === 'user' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                      <User className="w-4 h-4 text-white" />
                    </div>
                  )}
                </div>
              ))}
              
              {isLoading && (
                <div className="flex justify-start">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div className="bg-gray-100 rounded-2xl px-4 py-3 ml-3 text-sm">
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

          {/* Input Area */}
          <div className="px-6 py-4 border-t bg-gray-50">
            <div className="flex gap-3 items-end">
              <Input
                placeholder="Ask me anything about creating objectives..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyPress}
                disabled={isLoading}
                className="flex-1 rounded-xl border-2 border-gray-200 focus:border-blue-400"
              />
              <Button 
                onClick={handleSendMessage} 
                disabled={isLoading || !inputValue.trim()}
                className="rounded-xl px-4 py-2 bg-blue-600 hover:bg-blue-700"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
            
            <div className="flex items-center justify-between text-xs text-gray-600 mt-2">
              <span>💡 I'll help you create 3 clear, actionable objectives</span>
              <span className="text-blue-600">Press Enter to send</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}