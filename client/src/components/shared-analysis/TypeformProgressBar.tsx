import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Check, Brain } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';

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
  onCreateCoreRoleOutcomes?: () => void; // Callback to trigger analysis and navigate
}

export function TypeformProgressBar({ 
  currentStep, 
  totalSteps, 
  sections,
  className,
  contactName,
  contactEmail,
  responses,
  onCreateCoreRoleOutcomes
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
                  className="group transition-colors"
                  title="View collected information"
                >
                  <Brain className="w-4 h-4 text-transparent transition-colors duration-300 group-hover:text-blue-600" />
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
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-3 text-blue-600">Step 1: Personal Profile</h3>
                  <div className="grid grid-cols-[35%_65%] gap-x-4 bg-white rounded border">
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Full Name:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.fullName || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Email:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.email || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Mobile:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.mobile || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Birthday:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.birthday || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Passions:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.passions || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Personality:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.personality || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Tech Comfort:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.techComfortLevel || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Current Reading:</div>
                    <div className="px-3 py-2 border-b">{responses.step1.currentReading || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50">Free Time:</div>
                    <div className="px-3 py-2">{responses.step1.freeTime || <span className="text-gray-400">Not provided</span>}</div>
                  </div>
                </div>
              )}
              
              {/* Step 2: Business Profile */}
              {responses?.step2 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-3 text-blue-600">Step 2: Business Profile</h3>
                  <div className="grid grid-cols-[35%_65%] gap-x-4 bg-white rounded border">
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Industry:</div>
                    <div className="px-3 py-2 border-b">{responses.step2.industryType || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Business Description:</div>
                    <div className="px-3 py-2 border-b">{responses.step2.businessDescription || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Business Running Length:</div>
                    <div className="px-3 py-2 border-b">{responses.step2.businessRunningLength || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Website:</div>
                    <div className="px-3 py-2 border-b">{responses.step2.website || <span className="text-gray-400">Not provided</span>}</div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Social Pages:</div>
                    <div className="px-3 py-2 border-b">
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
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Primary Client Types:</div>
                    <div className="px-3 py-2 border-b">
                      {responses.step2.primaryClientTypes && responses.step2.primaryClientTypes.length > 0 
                        ? responses.step2.primaryClientTypes.join(', ') 
                        : <span className="text-gray-400">Not provided</span>}
                    </div>
                    
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Core Company Values:</div>
                    <div className="px-3 py-2 border-b">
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
                    
                    <div className="font-medium px-3 py-2 bg-gray-50">Current Software Tools:</div>
                    <div className="px-3 py-2">
                      {responses.step2.currentSoftwareTools && responses.step2.currentSoftwareTools.length > 0 
                        ? responses.step2.currentSoftwareTools.join(', ')
                        : <span className="text-gray-400">Not provided</span>}
                    </div>
                  </div>
                </div>
              )}
              
              {/* Step 3: Operational Insights */}
              {responses?.step3 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-3 text-blue-600">Step 3: Operational Insights</h3>
                  <div className="grid grid-cols-[35%_65%] gap-x-4 bg-white rounded border">
                    {/* Current Challenges */}
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Current Challenges:</div>
                    <div className="px-3 py-2 border-b">
                      {Array.isArray(responses.step3.currentChallenges) && responses.step3.currentChallenges.length > 0
                        ? responses.step3.currentChallenges.join(', ')
                        : typeof responses.step3.currentChallenges === 'string' && responses.step3.currentChallenges
                        ? responses.step3.currentChallenges
                        : <span className="text-gray-400">Not provided</span>}
                    </div>
                    
                    {/* Time Allocation */}
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Time Allocation:</div>
                    <div className="px-3 py-2 border-b">
                      <div className="text-sm space-y-1">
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
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Team Structure:</div>
                    <div className="px-3 py-2 border-b">
                      <div className="text-sm space-y-1">
                        <div>Total Employees: {responses.step3.teamStructure?.totalEmployees !== undefined 
                          ? responses.step3.teamStructure.totalEmployees 
                          : <span className="text-gray-400">Not provided</span>}
                        </div>
                        <div>Description: {responses.step3.teamStructure?.teamDescription 
                          || <span className="text-gray-400">Not provided</span>}
                        </div>
                      </div>
                    </div>
                    
                    {/* Busy Impact Ratings */}
                    <div className="font-medium px-3 py-2 bg-gray-50 border-b">Business Performance Rating:</div>
                    <div className="px-3 py-2 border-b">
                      <div className="text-sm space-y-1">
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
                    <div className="font-medium px-3 py-2 bg-gray-50">12-Month Goals:</div>
                    <div className="px-3 py-2">{responses.step3.goals12Months || <span className="text-gray-400">Not provided</span>}</div>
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
          <DialogFooter className="mt-4">
            <Button 
              onClick={() => {
                setShowFieldsModal(false);
                // Trigger the analysis and navigate to Core Role Objectives
                if (onCreateCoreRoleOutcomes) {
                  onCreateCoreRoleOutcomes();
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Create Core Role Outcomes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}