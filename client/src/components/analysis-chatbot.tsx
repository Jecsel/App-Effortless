import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { 
  MessageCircle, 
  Send, 
  Bot, 
  User, 
  Edit3, 
  Check, 
  X, 
  Loader2,
  Brain,
  RefreshCw
} from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: string[];
  editableSection?: {
    sectionName: string;
    currentData: any;
    suggestedData: any;
  };
}

interface AnalysisChatbotProps {
  meetingId: number;
  analysis: any;
  token: string;
  onAnalysisUpdate: (updatedAnalysis: any) => void;
}

export function AnalysisChatbot({ meetingId, analysis, token, onAnalysisUpdate }: AnalysisChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initial welcome message
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const welcomeMessage: Message = {
        id: '1',
        role: 'assistant',
        content: `Hello! I'm here to help you review and validate this sales analysis. I can:

• Guide you through each section of the analysis
• Help you spot any inaccuracies or missing information
• Suggest improvements based on the meeting transcript
• Update specific sections when you make corrections
• Trigger a re-analysis if needed

What would you like to explore first?`,
        timestamp: new Date(),
        suggestions: [
          'Review Current Challenges',
          'Check Company Values accuracy',
          'Validate Role Specifications',
          'Examine Job Description details',
          'Assess Talent Profile requirements'
        ]
      };
      setMessages([welcomeMessage]);
    }
  }, [isOpen, messages.length]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Chat with AI about the analysis
  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest('/api/chatbot/analyze', {
        method: 'POST',
        data: {
          message,
          meetingId,
          analysis,
          token
        }
      });
      return response;
    },
    onSuccess: (response) => {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: response.message,
        timestamp: new Date(),
        suggestions: response.suggestions,
        editableSection: response.editableSection
      };
      setMessages(prev => [...prev, assistantMessage]);
      setIsLoading(false);
    },
    onError: (error) => {
      toast({
        title: "Chat Error",
        description: "Failed to get response from AI assistant",
        variant: "destructive"
      });
      setIsLoading(false);
    }
  });

  // Update analysis section
  const updateSectionMutation = useMutation({
    mutationFn: async ({ sectionName, updatedData }: { sectionName: string; updatedData: any }) => {
      const response = await apiRequest('/api/chatbot/update-section', {
        method: 'POST',
        data: {
          meetingId,
          token,
          sectionName,
          updatedData
        }
      });
      return response;
    },
    onSuccess: (response) => {
      onAnalysisUpdate(response.updatedAnalysis);
      setEditingSection(null);
      setEditData(null);
      toast({
        title: "Analysis Updated",
        description: "The section has been successfully updated"
      });
      
      // Add confirmation message
      const confirmMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Great! I've updated the ${editingSection} section with your changes. The analysis now reflects your corrections. Would you like me to re-analyze the entire meeting with these updates, or continue reviewing other sections?`,
        timestamp: new Date(),
        suggestions: [
          'Re-analyze with updates',
          'Continue reviewing other sections',
          'Validate all changes'
        ]
      };
      setMessages(prev => [...prev, confirmMessage]);
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: "Failed to update the analysis section",
        variant: "destructive"
      });
    }
  });

  // Re-analyze meeting
  const reAnalyzeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`/api/chatbot/re-analyze/${meetingId}`, {
        method: 'POST',
        data: { token }
      });
      return response;
    },
    onSuccess: (response) => {
      onAnalysisUpdate(response.analysis);
      toast({
        title: "Re-analysis Complete",
        description: "The meeting has been re-analyzed with updated context"
      });
      
      const reAnalysisMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Perfect! I've completed the re-analysis incorporating all your feedback. The analysis now provides more accurate insights based on your corrections. Feel free to review the updated sections or ask me about any specific aspects.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, reAnalysisMessage]);
    },
    onError: (error) => {
      toast({
        title: "Re-analysis Failed",
        description: "Failed to re-analyze the meeting",
        variant: "destructive"
      });
    }
  });

  const handleSendMessage = () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    // Handle special commands
    if (inputValue.toLowerCase().includes('re-analyze') || inputValue.toLowerCase().includes('reanalyze')) {
      reAnalyzeMutation.mutate();
      setIsLoading(false);
      return;
    }

    chatMutation.mutate(inputValue.trim());
  };

  const handleSuggestionClick = (suggestion: string) => {
    setInputValue(suggestion);
    handleSendMessage();
  };

  const handleEditSection = (editableSection: any) => {
    setEditingSection(editableSection.sectionName);
    setEditData(editableSection.suggestedData);
  };

  const handleSaveEdit = () => {
    if (editingSection && editData) {
      updateSectionMutation.mutate({
        sectionName: editingSection,
        updatedData: editData
      });
    }
  };

  const handleCancelEdit = () => {
    setEditingSection(null);
    setEditData(null);
  };

  return (
    <>
      {/* Floating Chat Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(true)}
          size="lg"
          className="rounded-full shadow-lg bg-blue-600 hover:bg-blue-700 text-white"
        >
          <MessageCircle className="w-5 h-5 mr-2" />
          AI Assistant
        </Button>
      </div>

      {/* Chat Interface */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] p-0">
          <DialogHeader className="p-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-blue-600" />
              Analysis Assistant
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col h-[60vh]">
            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {message.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                        <Bot className="w-4 h-4 text-blue-600" />
                      </div>
                    )}
                    
                    <div className={`max-w-[80%] ${message.role === 'user' ? 'order-first' : ''}`}>
                      <div
                        className={`p-3 rounded-lg ${
                          message.role === 'user'
                            ? 'bg-blue-600 text-white ml-auto'
                            : 'bg-gray-100 text-gray-900'
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                      </div>
                      
                      {message.suggestions && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {message.suggestions.map((suggestion, index) => (
                            <Button
                              key={index}
                              variant="outline"
                              size="sm"
                              onClick={() => handleSuggestionClick(suggestion)}
                              className="text-xs"
                            >
                              {suggestion}
                            </Button>
                          ))}
                        </div>
                      )}

                      {message.editableSection && (
                        <div className="mt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditSection(message.editableSection)}
                            className="text-xs"
                          >
                            <Edit3 className="w-3 h-3 mr-1" />
                            Edit {message.editableSection.sectionName}
                          </Button>
                        </div>
                      )}
                    </div>

                    {message.role === 'user' && (
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4 text-gray-600" />
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex gap-3 justify-start">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="bg-gray-100 text-gray-900 p-3 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm">Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div ref={messagesEndRef} />
            </ScrollArea>

            {/* Input */}
            <div className="p-4 border-t">
              <div className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask me about the analysis..."
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!inputValue.trim() || isLoading}
                  size="sm"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Section Dialog */}
      <Dialog open={!!editingSection} onOpenChange={() => handleCancelEdit()}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Edit {editingSection}</DialogTitle>
          </DialogHeader>
          
          {editData && (
            <div className="space-y-4">
              <ScrollArea className="max-h-[50vh]">
                <Textarea
                  value={JSON.stringify(editData, null, 2)}
                  onChange={(e) => {
                    try {
                      setEditData(JSON.parse(e.target.value));
                    } catch (error) {
                      // Keep the text for user to fix
                    }
                  }}
                  className="min-h-[300px] font-mono text-sm"
                  placeholder="Edit the section data..."
                />
              </ScrollArea>
              
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={handleCancelEdit}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveEdit}
                  disabled={updateSectionMutation.isPending}
                >
                  <Check className="w-4 h-4 mr-2" />
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}