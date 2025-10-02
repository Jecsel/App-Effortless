import React, { useState } from 'react';
import { Brain, X, Copy, Check, ChevronDown, ChevronUp, Cpu, Info, User, Clock, CheckCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';

interface ObjectivesPromptIndicatorProps {
  prompt?: string;
  model?: string;
  provider?: string;
  confidence?: number;
  evidence?: any[];
  timestamp?: string;
  className?: string;
  shareToken?: string;
  fieldType?: 'objectives' | 'keyTasks' | 'teamStructure';
}

export function ObjectivesPromptIndicator({ 
  prompt,
  model,
  provider,
  confidence = 0,
  evidence = [],
  timestamp,
  className = '',
  shareToken,
  fieldType = 'objectives'
}: ObjectivesPromptIndicatorProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    prompt: true,
    reasoning: false,
    model: false
  });
  
  // Extract sourceQuotes and summary from evidence
  const sourceQuotes = Array.isArray(evidence) ? evidence : [];
  const summary = sourceQuotes.length > 0 && typeof sourceQuotes[0] === 'object' && 'summary' in sourceQuotes[0] 
    ? sourceQuotes[0].summary 
    : '';
  
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };
  
  // Normalize confidence to 0-100 range if it's in 0-1 range
  const normalizedConfidence = confidence <= 1 && confidence > 0 ? confidence * 100 : confidence;
  
  const isKeyTasks = fieldType === 'keyTasks';
  const isTeamStructure = fieldType === 'teamStructure';
  
  const getTitle = () => {
    switch(fieldType) {
      case 'keyTasks':
        return 'Key Tasks';
      case 'teamStructure':
        return 'Team Structure';
      default:
        return 'Core Role Objectives';
    }
  };
  
  const title = getTitle();

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className={`p-1 rounded hover:bg-gray-100 transition-colors ${className}`}
        title={`View AI prompt and reasoning for ${title}`}
        data-testid={`button-${fieldType}-prompt`}
      >
        <Brain className="w-5 h-5 text-gray-500 hover:text-purple-600" />
      </button>
      
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold flex items-center gap-2">
              <Brain className="w-6 h-6 text-purple-600" />
              {title} - AI Generation Details
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* AI Model & Provider */}
            <Card className="p-4 bg-purple-50 border-purple-200">
              <button
                onClick={() => toggleSection('model')}
                className="w-full flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-purple-600" />
                  <h3 className="font-semibold text-purple-900">AI Model Details</h3>
                </div>
                {expandedSections.model ? (
                  <ChevronUp className="w-4 h-4 text-purple-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-purple-600" />
                )}
              </button>
              
              {expandedSections.model && (
                <div className="mt-3 space-y-3">
                  <div className="flex items-center gap-4">
                    <Badge variant="outline" className="bg-white">
                      Provider: {provider || 'Anthropic'}
                    </Badge>
                    <Badge variant="outline" className="bg-white">
                      Model: {model || 'Claude Sonnet 4.0'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-purple-900">Analysis Confidence:</span>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2 w-32">
                        <div 
                          className="bg-purple-600 h-2 rounded-full transition-all"
                          style={{ width: `${Math.min(normalizedConfidence || 85, 100)}%` }}
                        />
                      </div>
                      <Badge 
                        variant="outline" 
                        className={`${
                          normalizedConfidence >= 80 
                            ? 'bg-green-50 text-green-700 border-green-300' 
                            : normalizedConfidence >= 60 
                            ? 'bg-yellow-50 text-yellow-700 border-yellow-300'
                            : 'bg-orange-50 text-orange-700 border-orange-300'
                        }`}
                      >
                        {(normalizedConfidence || 85).toFixed(0)}%
                      </Badge>
                    </div>
                  </div>
                  {timestamp && (
                    <p className="text-sm text-gray-600">
                      Generated: {format(new Date(timestamp), 'PPp')}
                    </p>
                  )}
                </div>
              )}
            </Card>
            
            {/* Prompt Section */}
            <Card className="p-4">
              <button
                onClick={() => toggleSection('prompt')}
                className="w-full flex items-center justify-between text-left"
              >
                <h3 className="font-semibold text-gray-900">AI Prompt Used</h3>
                {expandedSections.prompt ? (
                  <ChevronUp className="w-4 h-4 text-gray-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-600" />
                )}
              </button>
              
              {expandedSections.prompt && (
                <>
                  <Separator className="my-3" />
                  <div className="relative">
                    <ScrollArea className="max-h-60">
                      <pre className="text-sm text-gray-700 whitespace-pre-wrap font-mono bg-gray-50 p-4 rounded">
                        {prompt || (isTeamStructure 
                          ? `Extract comprehensive team structure information from the transcript:

1. **Team Composition**:
   - Total team size (employees + contractors)
   - Full-time vs part-time breakdown
   - Employee vs contractor split

2. **Detailed Roles**:
   - Each team member's title/role
   - Their specialization areas
   - Experience level (junior/mid/senior)
   - Employment type (full-time/part-time/contractor)

3. **Work Arrangements**:
   - Remote/hybrid/onsite policies
   - Geographic distribution
   - Time zones covered

4. **Organizational Structure**:
   - Reporting lines
   - Departments/teams
   - Management style

5. **Capacity & Growth**:
   - Current capacity utilization
   - Hiring plans (if mentioned)
   - Skills gaps or needs

Provide specific evidence quotes from the transcript for each extracted data point.`
                          : isKeyTasks 
                          ? `Based on the Core Role Objectives, generate comprehensive key tasks that:

1. Directly support each core objective (5-7 tasks per objective)
2. Are specific, actionable, and measurable
3. Can be effectively delegated to a virtual assistant
4. Cover all essential business functions
5. Include impact and effort ratings for delegation prioritization

Each objective should have between 5-7 tasks that directly contribute to achieving it.

Each task should be categorized under:
- Communication (client emails, follow-ups, scheduling)
- Bookkeeping (invoicing, expense tracking, financial reports)
- Operations/Compliance (documentation, processes, compliance checks)
- Systems/Processes (automation, tool management, workflow optimization)

Format: [Verb] [Noun] using [Tool/Method] [Frequency]`
                          : `Based on the comprehensive data collected from Steps 1-3 (Personal Profile, Business Overview, and Operational Insights), generate 3-5 SMART core role objectives that:

1. Directly address the identified challenges and pain points
2. Align with the 12-month goals
3. Consider the current time allocation and team structure
4. Focus on measurable business outcomes
5. Support the overall business growth strategy

Each objective should be:
- Specific and clearly defined
- Measurable with concrete metrics
- Achievable within the role's scope
- Relevant to the business priorities
- Time-bound (though timeline is hidden in UI)

Use the actual transcript data and analysis to create objectives that are highly personalized and actionable.`)}
                      </pre>
                    </ScrollArea>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="absolute top-2 right-2"
                      onClick={() => copyToClipboard(prompt || 'No prompt available')}
                    >
                      {copiedPrompt ? (
                        <Check className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </>
              )}
            </Card>
            
            {/* Source Evidence Section */}
            <Card className="p-4">
              <button
                onClick={() => toggleSection('reasoning')}
                className="w-full flex items-center justify-between text-left"
              >
                <h3 className="font-semibold text-gray-900">
                  Source Evidence {sourceQuotes && sourceQuotes.length > 0 && `(${sourceQuotes.length} quote${sourceQuotes.length > 1 ? 's' : ''})`}
                </h3>
                {expandedSections.reasoning ? (
                  <ChevronUp className="w-4 h-4 text-gray-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-600" />
                )}
              </button>
              
              {expandedSections.reasoning && (
                <>
                  <Separator className="my-3" />
                  <div className="space-y-4">
                    {/* Analysis Summary */}
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                          <Info className="w-4 h-4 text-blue-600" />
                        </div>
                        <span className="text-sm font-medium text-gray-700">Analysis Summary</span>
                      </div>
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-700">
                          {isTeamStructure ? (
                            summary || "AI analyzed the transcript to identify team structure, roles, and organizational details. The analysis extracted employee counts, specific roles, and work arrangements based on direct mentions in the conversation."
                          ) : isKeyTasks ? (
                            summary || "AI generated key tasks based on the core role objectives, categorizing them by business function and assessing their delegation readiness."
                          ) : (
                            summary || "AI analyzed all collected data to generate SMART objectives that align with business goals and address current challenges."
                          )}
                        </p>
                      </div>
                    </div>
                    
                    {/* Source Quotes */}
                    {sourceQuotes && sourceQuotes.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-gray-700 mb-2">Relevant quotes from the meeting transcript:</p>
                        <div className="space-y-2">
                          {sourceQuotes.map((item: any, idx: number) => (
                            <div key={idx} className="bg-gray-50 p-3 rounded-lg">
                              <p className="text-sm text-gray-700 italic mb-2">
                                "{typeof item === 'string' ? item : (item.quote || item.text || item)}"
                              </p>
                              <div className="flex items-center gap-4 text-xs text-gray-500">
                                {item.speaker && (
                                  <span className="flex items-center gap-1">
                                    <User className="w-3 h-3" />
                                    {item.speaker}
                                  </span>
                                )}
                                {item.timestamp && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {item.timestamp}
                                  </span>
                                )}
                                {item.confidence && (
                                  <span className="flex items-center gap-1">
                                    <CheckCircle className="w-3 h-3" />
                                    {Math.round(item.confidence * 100)}% match
                                  </span>
                                )}
                              </div>
                              {item.reason && (
                                <p className="mt-2 text-xs text-gray-600 border-l-2 border-gray-300 pl-2">
                                  {item.reason}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* If no evidence is available */}
                    {(!sourceQuotes || sourceQuotes.length === 0) && (!evidence || evidence.length === 0) && (
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-500 italic">
                          No specific source quotes available for this field. The analysis was based on general transcript context and patterns.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </Card>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}