import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Check, Brain } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';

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
  responses?: any; // Response data from the form
}

export function TypeformProgressBar({ 
  currentStep, 
  totalSteps, 
  sections,
  className,
  contactName,
  contactEmail,
  responses
}: TypeformProgressBarProps) {
  const progress = Math.round((currentStep / totalSteps) * 100);
  const [showFieldsModal, setShowFieldsModal] = useState(false);
  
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
                <button
                  onClick={() => setShowFieldsModal(true)}
                  className="hover:text-blue-600 transition-colors"
                  title="View collected information"
                >
                  <Brain className="w-4 h-4" />
                </button>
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
      
      {/* Fields Modal */}
      <Dialog open={showFieldsModal} onOpenChange={setShowFieldsModal}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Collected Information (Steps 1-3)</DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh] pr-4">
            <div className="space-y-6">
              {/* Step 1: Personal Profile */}
              {responses?.step1 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3 text-blue-600">Step 1: Personal Profile</h3>
                  <div className="grid grid-cols-[35%_65%] gap-y-2 gap-x-4 pl-4">
                    <div className="font-medium">Full Name:</div>
                    <div>{responses.step1.fullName || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Email:</div>
                    <div>{responses.step1.email || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Mobile:</div>
                    <div>{responses.step1.mobile || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Birthday:</div>
                    <div>{responses.step1.birthday || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Passions:</div>
                    <div>{responses.step1.passions || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Personality:</div>
                    <div>{responses.step1.personality || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Tech Comfort:</div>
                    <div>{responses.step1.techComfortLevel || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Current Reading:</div>
                    <div>{responses.step1.currentReading || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Free Time:</div>
                    <div>{responses.step1.freeTime || <span className="text-gray-400">Not provided</span>}</div>
                  </div>
                </div>
              )}
              
              {/* Step 2: Business Profile */}
              {responses?.step2 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3 text-blue-600">Step 2: Business Profile</h3>
                  <div className="grid grid-cols-[35%_65%] gap-y-2 gap-x-4 pl-4">
                    <div className="font-medium">Industry:</div>
                    <div>{responses.step2.industryType || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Business Description:</div>
                    <div>{responses.step2.businessDescription || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Business Running Length:</div>
                    <div>{responses.step2.businessRunningLength || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Website:</div>
                    <div>{responses.step2.website || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium">Social Pages:</div>
                    <div>
                      {responses.step2.socialPages && responses.step2.socialPages.length > 0 ? (
                        <div>
                          {responses.step2.socialPages.map((page: string, idx: number) => (
                            <div key={idx} className="text-sm">{page}</div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">Not provided</span>
                      )}
                    </div>
                    
                    <div className="font-medium">Primary Client Types:</div>
                    <div>
                      {responses.step2.primaryClientTypes && responses.step2.primaryClientTypes.length > 0 
                        ? responses.step2.primaryClientTypes.join(', ') 
                        : <span className="text-gray-400">Not provided</span>}
                    </div>
                    
                    <div className="font-medium">Core Company Values:</div>
                    <div>
                      {responses.step2.coreCompanyValues && responses.step2.coreCompanyValues.length > 0 ? (
                        <div>
                          {responses.step2.coreCompanyValues.map((value: string, idx: number) => (
                            <div key={idx} className="text-sm">• {value}</div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">Not provided</span>
                      )}
                    </div>
                    
                    <div className="font-medium">Current Software Tools:</div>
                    <div>
                      {responses.step2.currentSoftwareTools && responses.step2.currentSoftwareTools.length > 0 
                        ? responses.step2.currentSoftwareTools.join(', ')
                        : <span className="text-gray-400">Not provided</span>}
                    </div>
                  </div>
                </div>
              )}
              
              {/* Step 3: Operational Insights */}
              {responses?.step3 && (
                <div>
                  <h3 className="font-semibold text-lg mb-3 text-blue-600">Step 3: Operational Insights</h3>
                  <div className="space-y-2 pl-4">
                    {/* Current Challenges */}
                    <div>
                      <span className="font-medium">Current Challenges:</span> {
                        Array.isArray(responses.step3.currentChallenges) && responses.step3.currentChallenges.length > 0
                          ? responses.step3.currentChallenges.join(', ')
                          : typeof responses.step3.currentChallenges === 'string' && responses.step3.currentChallenges
                          ? responses.step3.currentChallenges
                          : <span className="text-gray-400">Not provided</span>
                      }
                    </div>
                    
                    {/* Time Allocation */}
                    <div>
                      <span className="font-medium">Time Allocation:</span>
                      <div className="pl-4 mt-1 text-sm">
                        <div>Admin Work: {responses.step3.timeAllocation?.adminWork !== undefined 
                          ? `${responses.step3.timeAllocation.adminWork}%` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Client Work: {responses.step3.timeAllocation?.clientWork !== undefined 
                          ? `${responses.step3.timeAllocation.clientWork}%` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Business Development: {responses.step3.timeAllocation?.businessDevelopment !== undefined 
                          ? `${responses.step3.timeAllocation.businessDevelopment}%` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Other: {responses.step3.timeAllocation?.other !== undefined 
                          ? `${responses.step3.timeAllocation.other}%` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                      </div>
                    </div>
                    
                    {/* Team Structure */}
                    <div>
                      <span className="font-medium">Team Structure:</span>
                      <div className="pl-4 mt-1 text-sm">
                        <div>Total Employees: {responses.step3.teamStructure?.totalEmployees !== undefined 
                          ? responses.step3.teamStructure.totalEmployees 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div className="mt-1">Description: {responses.step3.teamStructure?.teamDescription 
                          || <span className="text-gray-400">Not provided</span>}
                        </div>
                      </div>
                    </div>
                    
                    {/* Busy Impact Ratings */}
                    <div>
                      <span className="font-medium">Business Performance Rating:</span>
                      <div className="pl-4 mt-1 text-sm">
                        <div>Client Support: {responses.step3.busyImpact?.clientSupport !== undefined 
                          ? `${responses.step3.busyImpact.clientSupport}/5` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Invoicing: {responses.step3.busyImpact?.invoicing !== undefined 
                          ? `${responses.step3.busyImpact.invoicing}/5` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Bookkeeping: {responses.step3.busyImpact?.bookKeeping !== undefined 
                          ? `${responses.step3.busyImpact.bookKeeping}/5` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Meetings: {responses.step3.busyImpact?.meetings !== undefined 
                          ? `${responses.step3.busyImpact.meetings}/5` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Compliance: {responses.step3.busyImpact?.compliance !== undefined 
                          ? `${responses.step3.busyImpact.compliance}/5` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Project Management: {responses.step3.busyImpact?.projectManagement !== undefined 
                          ? `${responses.step3.busyImpact.projectManagement}/5` 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                      </div>
                    </div>
                    
                    {/* Goals for Next 12 Months */}
                    <div>
                      <span className="font-medium">12-Month Goals:</span>
                      <div className="mt-1">{responses.step3.goals12Months || <span className="text-gray-400">Not provided</span>}</div>
                    </div>
                  </div>
                </div>
              )}
              
              {!responses?.step1 && !responses?.step2 && !responses?.step3 && (
                <div className="text-gray-500 text-center py-8">
                  No data has been collected yet. Complete the form steps to see information here.
                </div>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}