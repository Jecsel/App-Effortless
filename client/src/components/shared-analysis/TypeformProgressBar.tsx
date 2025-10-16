import React from 'react';
import { cn } from '@/lib/utils';
import { Check, Brain } from 'lucide-react';

interface TypeformProgressBarProps {
  currentStep: number;
  totalSteps: number;
  sections: {
    name: string;
    questions: number;
    completed: boolean;
  }[];
  className?: string;
  contactName?: string;
  contactEmail?: string;
}

export function TypeformProgressBar({ 
  currentStep, 
  totalSteps, 
  sections,
  className,
  contactName,
  contactEmail
}: TypeformProgressBarProps) {
  const progress = Math.round((currentStep / totalSteps) * 100);
  
  return (
    <div className={cn("fixed top-0 left-0 right-0 z-50 bg-white border-b shadow-sm", className)}>
      {/* Main progress bar */}
      <div className="h-1 bg-gray-200">
        <div 
          className="h-full bg-blue-600 transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      
      {/* Contact Information Display */}
      {(contactName || contactEmail) && (
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2">
          <div className="max-w-4xl mx-auto flex items-center justify-center space-x-4">
            {contactName && (
              <div className="text-sm font-medium text-gray-900">
                {contactName}
              </div>
            )}
            {contactName && contactEmail && (
              <div className="text-gray-400">•</div>
            )}
            {contactEmail && (
              <div className="text-sm text-gray-600 flex items-center gap-1">
                {contactEmail}
                <Brain className="w-4 h-4 text-gray-500" />
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Section indicators */}
      <div className="max-w-4xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {sections.map((section, index) => {
              const sectionStartStep = sections
                .slice(0, index)
                .reduce((acc, s) => acc + s.questions, 1);
              const sectionEndStep = sectionStartStep + section.questions - 1;
              const isActive = currentStep >= sectionStartStep && currentStep <= sectionEndStep;
              const isCompleted = section.completed;
              
              return (
                <div 
                  key={section.name}
                  className={cn(
                    "flex items-center gap-2 text-sm font-medium transition-colors",
                    isActive && "text-blue-600",
                    isCompleted && !isActive && "text-green-600",
                    !isActive && !isCompleted && "text-gray-400"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center transition-all",
                    isActive && "bg-blue-600 text-white",
                    isCompleted && !isActive && "bg-green-600 text-white",
                    !isActive && !isCompleted && "bg-gray-200 text-gray-400"
                  )}>
                    {isCompleted ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <span className="text-xs">{index + 1}</span>
                    )}
                  </div>
                  <span className="hidden sm:inline">{section.name}</span>
                </div>
              );
            })}
          </div>
          
          <div className="text-sm text-gray-600">
            <span className="font-medium">{currentStep}</span>
            <span className="text-gray-400"> / {totalSteps}</span>
          </div>
        </div>
      </div>
    </div>
  );
}