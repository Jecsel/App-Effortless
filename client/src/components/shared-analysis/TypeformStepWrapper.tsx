import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { ChevronUp, ChevronDown, Check, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { ObjectivesPromptIndicator } from '@/components/ui/objectives-prompt-indicator';

interface TypeformStepWrapperProps {
  questionNumber: number;
  totalQuestions: number;
  question: string;
  description?: string;
  children: React.ReactNode;
  onNext: () => void;
  onPrevious: () => void;
  canGoNext: boolean;
  canGoPrevious: boolean;
  isRequired?: boolean;
  error?: string;
  hint?: string;
  aiInsight?: {
    confidence: number;
    suggestion?: string;
    evidence?: string[];
  };
  fieldName?: string;
  fieldValue?: string | string[];
  aiMetadata?: {
    confidence?: number;
    evidence?: any[];
    summary?: string;
    dataSource?: 'ai_transcript' | 'ai_analysis' | 'ghl_crm' | 'manual_entry' | 'unknown';
    analysisTimestamp?: string;
    hasAnalysis?: boolean;
    details?: any;
  };
  shareToken?: string;
  hideNavigation?: boolean;
}

export function TypeformStepWrapper({
  questionNumber,
  totalQuestions,
  question,
  description,
  children,
  onNext,
  onPrevious,
  canGoNext,
  canGoPrevious,
  isRequired = false,
  error,
  hint,
  aiInsight,
  fieldName,
  fieldValue,
  aiMetadata,
  shareToken,
  hideNavigation = false
}: TypeformStepWrapperProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  
  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Prevent navigation when typing in inputs
      const activeElement = document.activeElement;
      const isTyping = activeElement?.tagName === 'INPUT' || 
                      activeElement?.tagName === 'TEXTAREA' ||
                      activeElement?.getAttribute('contenteditable') === 'true';
      
      if (!isTyping) {
        if (e.key === 'Enter' && canGoNext && !e.shiftKey) {
          e.preventDefault();
          handleNext();
        } else if (e.key === 'Enter' && canGoPrevious && e.shiftKey) {
          e.preventDefault();
          handlePrevious();
        }
      }
      
      // Arrow key navigation (always available)
      if (e.key === 'ArrowUp' && canGoPrevious && e.ctrlKey) {
        e.preventDefault();
        handlePrevious();
      } else if (e.key === 'ArrowDown' && canGoNext && e.ctrlKey) {
        e.preventDefault();
        handleNext();
      }
    };
    
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [canGoNext, canGoPrevious]);
  
  // Auto-focus first input
  useEffect(() => {
    const timer = setTimeout(() => {
      const firstInput = contentRef.current?.querySelector('input, textarea, select, [contenteditable="true"]');
      if (firstInput instanceof HTMLElement) {
        firstInput.focus();
      }
    }, 300);
    
    return () => clearTimeout(timer);
  }, [questionNumber]);
  
  const handleNext = () => {
    if (!canGoNext || isAnimating) return;
    setIsAnimating(true);
    setTimeout(() => {
      onNext();
      setIsAnimating(false);
    }, 200);
  };
  
  const handlePrevious = () => {
    if (!canGoPrevious || isAnimating) return;
    setIsAnimating(true);
    setTimeout(() => {
      onPrevious();
      setIsAnimating(false);
    }, 200);
  };
  
  return (
    <div className="min-h-screen flex flex-col pt-24">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={questionNumber}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="w-full max-w-2xl"
          >
            <div className="space-y-6">
              {/* Question Header */}
              <div className="space-y-2">
                <div className="flex items-start gap-4">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-600 font-semibold text-sm flex-shrink-0">
                    {questionNumber}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start gap-2">
                      <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 flex-1">
                        {question}
                        {isRequired && <span className="text-red-500 ml-1">*</span>}
                      </h2>
                      {/* AI Field Indicator - Consolidate team structure fields into one indicator */}
                      {(() => {
                        // List of busy impact fields that should not have brain icons (fields 25-30)
                        const busyImpactFields = [
                          'quoteResponseScore',
                          'jobUpdateScore',
                          'communicationScore',
                          'projectCompletionScore',
                          'accuracyScore',
                          'safetyScore',
                          'teamCoordinationScore'
                        ];
                        
                        // Skip brain icons for busy impact fields (fields 25-30)
                        if (busyImpactFields.includes(fieldName || '')) {
                          // Show normal AI indicator for busy impact fields
                          return (
                            <AIFieldIndicator
                              fieldName={question || fieldName || ''}
                              fieldValue={fieldValue}
                              confidence={aiMetadata?.confidence || 0}
                              evidence={aiMetadata?.evidence || []}
                              summary={aiMetadata?.summary}
                              dataSource={aiMetadata?.dataSource || 'unknown'}
                              analysisTimestamp={aiMetadata?.analysisTimestamp}
                              hasAnalysis={aiMetadata?.hasAnalysis}
                              details={aiMetadata?.details}
                              shareToken={shareToken}
                              className="mt-1"
                            />
                          );
                        }
                        
                        // Show special prompt indicator for objectives (Core Role Objectives)
                        if (fieldName === 'objectives') {
                          return (
                            <ObjectivesPromptIndicator
                              prompt={aiMetadata?.details?.analysisPrompt}
                              model={aiMetadata?.details?.aiModel}
                              provider={aiMetadata?.details?.aiProvider}
                              confidence={aiMetadata?.confidence || 0}
                              evidence={aiMetadata?.evidence || aiMetadata?.details?.sourceQuotes || []}
                              timestamp={aiMetadata?.analysisTimestamp || aiMetadata?.details?.analysisTimestamp}
                              shareToken={shareToken}
                              className="mt-1"
                              fieldType="objectives"
                            />
                          );
                        }
                        
                        // Show special prompt indicator for keyTasks
                        if (fieldName === 'keyTasks') {
                          return (
                            <ObjectivesPromptIndicator
                              prompt={aiMetadata?.details?.analysisPrompt}
                              model={aiMetadata?.details?.aiModel}
                              provider={aiMetadata?.details?.aiProvider}
                              confidence={aiMetadata?.confidence || 0}
                              evidence={aiMetadata?.evidence || aiMetadata?.details?.sourceQuotes || []}
                              timestamp={aiMetadata?.analysisTimestamp || aiMetadata?.details?.analysisTimestamp}
                              shareToken={shareToken}
                              className="mt-1"
                              fieldType="keyTasks"
                            />
                          );
                        }
                        
                        // For both team structure fields (totalEmployees and teamDescription), show prompt indicator
                        if (fieldName === 'totalEmployees' || fieldName === 'teamDescription') {
                          return (
                            <ObjectivesPromptIndicator
                              prompt={aiMetadata?.details?.analysisPrompt}
                              model={aiMetadata?.details?.aiModel}
                              provider={aiMetadata?.details?.aiProvider}
                              confidence={aiMetadata?.confidence || 0}
                              evidence={aiMetadata?.evidence || aiMetadata?.details?.sourceQuotes || []}
                              timestamp={aiMetadata?.analysisTimestamp || aiMetadata?.details?.analysisTimestamp}
                              shareToken={shareToken}
                              className="mt-1"
                              fieldType="teamStructure"
                            />
                          );
                        }
                        
                        // For all other fields, show normal AI indicator
                        return (
                          <AIFieldIndicator
                            fieldName={question || fieldName || ''}
                            fieldValue={fieldValue}
                            confidence={aiMetadata?.confidence || 0}
                            evidence={aiMetadata?.evidence || []}
                            summary={aiMetadata?.summary}
                            dataSource={aiMetadata?.dataSource || 'unknown'}
                            analysisTimestamp={aiMetadata?.analysisTimestamp}
                            hasAnalysis={aiMetadata?.hasAnalysis}
                            details={aiMetadata?.details}
                            shareToken={shareToken}
                            className="mt-1"
                          />
                        );
                      })()}
                    </div>
                    {description && (
                      <p className="mt-2 text-gray-600">{description}</p>
                    )}
                  </div>
                </div>
              </div>
              
              {/* AI Insight (if available) */}
              {aiInsight && aiInsight.confidence > 0.6 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="bg-blue-50 border border-blue-200 rounded-lg p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-xs font-bold">AI</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-blue-900">AI Suggestion</span>
                        <span className="text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full">
                          {Math.round(aiInsight.confidence * 100)}% confident
                        </span>
                      </div>
                      {aiInsight.suggestion && (
                        <p className="text-sm text-blue-800">{aiInsight.suggestion}</p>
                      )}
                      {aiInsight.evidence && aiInsight.evidence.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {aiInsight.evidence.slice(0, 2).map((evidence, idx) => (
                            <p key={idx} className="text-xs text-blue-600 italic">
                              "{evidence}"
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
              
              {/* Input Area */}
              <div ref={contentRef} className="space-y-4">
                {children}
              </div>
              
              {/* Error Message */}
              {error && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-start gap-2 text-red-600"
                >
                  <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <p className="text-sm">{error}</p>
                </motion.div>
              )}
              
              {/* Hint */}
              {hint && !error && (
                <p className="text-sm text-gray-500 italic">{hint}</p>
              )}
              
              {/* Navigation Buttons - Hide when hideNavigation is true */}
              {!hideNavigation && (
                <div className="flex items-center justify-between pt-8">
                  <Button
                    variant="ghost"
                    onClick={handlePrevious}
                    disabled={!canGoPrevious || isAnimating}
                    className="flex items-center gap-2"
                  >
                    <ChevronUp className="w-4 h-4" />
                    Previous
                  </Button>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={handleNext}
                      disabled={!canGoNext || isAnimating}
                      className="flex items-center gap-2 min-w-[100px]"
                    >
                      {questionNumber === totalQuestions ? (
                        <>
                          Approve
                          <Check className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          Approve
                          <ChevronDown className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      
      {/* Skip Option for Optional Fields */}
      {!isRequired && !hideNavigation && (
        <div className="text-center pb-4">
          <button
            onClick={handleNext}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
            disabled={isAnimating}
          >
            Skip this question
          </button>
        </div>
      )}
    </div>
  );
}