// Step 4: Role Objectives Review Dashboard - Side-by-Side Interface
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CheckCircle, Clock, Edit3, Save, X, Target, CheckSquare, Loader2 } from 'lucide-react';
import { roleObjectivesSchema, RoleObjectives } from '../../../../shared/types/sharedAnalysisWorkflow';
import { cn } from '@/lib/utils';

// Objective with approval status
interface ReviewableObjective {
  id: number;
  text: string;
  originalText: string;
  isApproved: boolean;
  isEditing: boolean;
  hasChanges: boolean;
  fullObjective?: any; // Full objective data including responsibilities, metrics, etc.
}

interface StepRoleObjectivesProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<RoleObjectives>;
  onDataChange: (data: Partial<RoleObjectives>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<RoleObjectives>;
}

export function StepRoleObjectives({
  shareToken,
  meetingId,
  initialData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions,
}: StepRoleObjectivesProps) {
  // State for reviewable objectives with approval status
  const [objectives, setObjectives] = useState<ReviewableObjective[]>([]);
  const [selectedObjectiveId, setSelectedObjectiveId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState<string>('');

  // Initialize objectives from initial data
  useEffect(() => {
    console.log('🔍 StepRoleObjectives initialData:', initialData);
    console.log('🔑 shareToken available:', !!shareToken, shareToken?.slice(0, 10) + '...');
    
    // Always try to fetch enhanced data from API first, regardless of initialData
    if (shareToken) {
      console.log('🔄 Fetching enhanced objectives from API...');
      fetchObjectivesFromAPI();
    } else if (initialData?.coreObjectives && initialData.coreObjectives.length > 0) {
      console.log('✅ Using coreObjectives from initialData (no shareToken):', initialData.coreObjectives);
      const reviewableObjectives = initialData.coreObjectives.map((obj, index) => {
        const text = typeof obj === 'string' ? obj : obj.objective;
        return {
          id: index,
          text,
          originalText: text,
          isApproved: false,
          isEditing: false,
          hasChanges: false,
          fullObjective: typeof obj === 'object' ? obj : null,
        };
      });
      setObjectives(reviewableObjectives);
      // Select first objective by default
      if (reviewableObjectives.length > 0) {
        setSelectedObjectiveId(reviewableObjectives[0].id);
      }
    } else {
      console.log('❌ No objectives found anywhere');
    }
  }, [initialData, shareToken]);

  // Auto-save changes (excluding initialData to prevent infinite loop)
  useEffect(() => {
    if (objectives.length === 0) return; // Don't save empty objectives on initial load
    
    const coreObjectivesData = objectives.map(obj => obj.text);
    const formData = {
      coreObjectives: coreObjectivesData,
      keyTasks: initialData?.keyTasks || [], // Keep existing key tasks unchanged
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [objectives, onDataChange]);

  // State management functions
  const selectedObjective = objectives.find(obj => obj.id === selectedObjectiveId);
  const allObjectivesApproved = objectives.length > 0 && objectives.every(obj => obj.isApproved);

  // Fetch objectives from API if not in initialData
  const fetchObjectivesFromAPI = async () => {
    try {
      console.log('🔄 Fetching objectives from API...');
      const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
      if (response.ok) {
        const data = await response.json();
        console.log('📥 API response for step 4:', data);
        
        // Check for enhanced objectives first, then fall back to regular objectives
        const objectivesSource = data.metadata?.enhancedObjectives || data.stepData?.coreObjectives;
        
        if (objectivesSource?.length > 0) {
          console.log('📋 Processing objectives source:', objectivesSource);
          const reviewableObjectives = objectivesSource.map((obj: any, index: number) => {
            const text = typeof obj === 'string' ? obj : obj.objective || obj;
            const fullObj = typeof obj === 'object' ? obj : null;
            console.log(`📝 Objective ${index + 1}:`, { text, fullObj });
            return {
              id: index,
              text,
              originalText: text,
              isApproved: false,
              isEditing: false,
              hasChanges: false,
              // Preserve the full objective data for detailed display
              fullObjective: fullObj,
            };
          });
          setObjectives(reviewableObjectives);
          // Select first objective by default
          if (reviewableObjectives.length > 0) {
            setSelectedObjectiveId(reviewableObjectives[0].id);
          }
          console.log('✅ Loaded objectives from API:', reviewableObjectives);
          console.log('📍 Source:', data.metadata?.enhancedObjectives ? 'enhancedObjectives' : 'stepData.coreObjectives');
        } else {
          console.log('❌ No objectives found in API response');
          console.log('📊 Available data:', { 
            stepData: data.stepData, 
            enhancedObjectives: data.metadata?.enhancedObjectives?.length || 0 
          });
        }
      }
    } catch (error) {
      console.error('❌ Failed to fetch objectives from API:', error);
    }
  };

  // Handle objective selection
  const handleSelectObjective = (id: number) => {
    console.log('🔄 Selecting objective ID:', id);
    
    // First, cancel any editing mode on the current objective
    setObjectives(prev => 
      prev.map(obj => ({ ...obj, isEditing: false }))
    );
    
    // Then set the new selected objective
    setSelectedObjectiveId(id);
    const objective = objectives.find(obj => obj.id === id);
    if (objective) {
      console.log('✅ Found objective:', objective.text);
      setEditingText(objective.text);
    } else {
      console.log('❌ Objective not found for ID:', id);
    }
  };

  // Handle edit mode toggle
  const handleStartEdit = () => {
    if (selectedObjective) {
      setObjectives(prev => 
        prev.map(obj => 
          obj.id === selectedObjectiveId 
            ? { ...obj, isEditing: true }
            : obj
        )
      );
      setEditingText(selectedObjective.text);
    }
  };

  // Handle save edit
  const handleSaveEdit = () => {
    if (selectedObjective && editingText.trim()) {
      setObjectives(prev => 
        prev.map(obj => 
          obj.id === selectedObjectiveId
            ? { 
                ...obj, 
                text: editingText.trim(), 
                isEditing: false,
                hasChanges: editingText.trim() !== obj.originalText 
              }
            : obj
        )
      );
    }
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    if (selectedObjective) {
      setObjectives(prev => 
        prev.map(obj => 
          obj.id === selectedObjectiveId
            ? { ...obj, isEditing: false }
            : obj
        )
      );
      setEditingText(selectedObjective.text);
    }
  };

  // Handle approval toggle
  const handleApprovalToggle = (id: number) => {
    setObjectives(prev => 
      prev.map(obj => 
        obj.id === id
          ? { ...obj, isApproved: !obj.isApproved }
          : obj
      )
    );
  };

  // Handle proceed to next step
  const handleProceed = () => {
    const completeData = {
      coreObjectives: objectives.map(obj => obj.text),
      keyTasks: initialData?.keyTasks || [],
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    onDataChange(completeData);
    onNext();
  };

  if (objectives.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
          <p className="text-gray-600">No objectives found. Please check the previous steps.</p>
        </div>
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Review & Approve Objectives</h2>
        <p className="text-gray-600">
          Review each objective, make edits if needed, and approve them to proceed.
        </p>
      </div>

      {/* Progress indicator */}
      <div className="bg-gray-50 rounded-lg p-4">
        <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
          <span>Progress: {objectives.filter(obj => obj.isApproved).length} of {objectives.length} approved</span>
          <span>{allObjectivesApproved ? '🎉 Ready to proceed!' : 'Review remaining objectives'}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-green-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(objectives.filter(obj => obj.isApproved).length / objectives.length) * 100}%` }}
          ></div>
        </div>
      </div>

      {/* Side-by-Side Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel - Objectives List */}
        <div className="lg:col-span-1">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="w-5 h-5" />
                Core Objectives ({objectives.length})
              </CardTitle>
              <CardDescription>
                Click an objective to review and edit
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-3">
                  {objectives.map((objective, index) => (
                    <div
                      key={objective.id}
                      onClick={() => handleSelectObjective(objective.id)}
                      className={cn(
                        "p-3 border rounded-lg cursor-pointer transition-all duration-200",
                        selectedObjectiveId === objective.id
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span className="bg-gray-100 text-gray-600 rounded-full w-6 h-6 flex items-center justify-center text-sm font-medium mt-0.5 flex-shrink-0">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 line-clamp-2">
                            {objective.text}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            {objective.isApproved ? (
                              <Badge className="bg-green-100 text-green-800 border-green-200">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Approved
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-600">
                                <Clock className="w-3 h-3 mr-1" />
                                Pending Review
                              </Badge>
                            )}
                            {objective.hasChanges && (
                              <Badge variant="outline" className="text-orange-600 border-orange-200">
                                Modified
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Right Panel - Objective Details */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Edit3 className="w-5 h-5" />
                  Objective Details
                </span>
                {selectedObjective && (
                  <div className="flex items-center gap-2">
                    {!selectedObjective.isEditing ? (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={handleStartEdit}
                      >
                        <Edit3 className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={handleCancelEdit}
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleSaveEdit}
                          disabled={!editingText.trim()}
                        >
                          <Save className="w-4 h-4 mr-1" />
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedObjective ? (
                <div className="space-y-6">
                  {console.log('🖥️ Rendering objective:', { 
                    id: selectedObjective.id, 
                    text: selectedObjective.text?.substring(0, 50) + '...', 
                    isEditing: selectedObjective.isEditing,
                    editingText: editingText?.substring(0, 50) + '...'
                  })}
                  {/* Objective Text */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Objective Text
                    </label>
                    {selectedObjective.isEditing ? (
                      <Textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        placeholder="Enter objective text..."
                        className="min-h-24"
                        autoFocus
                      />
                    ) : (
                      <div className="p-3 bg-gray-50 rounded-lg border">
                        <p className="text-gray-900">{selectedObjective.text}</p>
                      </div>
                    )}
                  </div>

                  {/* Changes indicator */}
                  {selectedObjective.hasChanges && (
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <div className="flex items-center gap-2 text-sm text-orange-800">
                        <span className="font-medium">Modified from original:</span>
                      </div>
                      <p className="text-sm text-orange-700 mt-1 italic">
                        "{selectedObjective.originalText}"
                      </p>
                    </div>
                  )}

                  {/* Enhanced Objective Details */}
                  {selectedObjective.fullObjective && (
                    <div className="space-y-4 border-t pt-4">
                      <h3 className="text-sm font-medium text-gray-900 mb-3">Objective Details</h3>
                      
                      {/* Responsibilities */}
                      {selectedObjective.fullObjective.priorityStructure?.coreResponsibilities && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Core Responsibilities
                          </label>
                          <div className="bg-blue-50 rounded-lg p-4">
                            <ul className="space-y-2">
                              {selectedObjective.fullObjective.priorityStructure.coreResponsibilities.map((responsibility: string, i: number) => (
                                <li key={i} className="text-sm text-gray-700 flex items-start gap-3">
                                  <span className="text-blue-600 font-bold mt-0.5 flex-shrink-0">•</span>
                                  <span className="flex-1">{responsibility}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                      
                      {/* Success Metrics */}
                      {selectedObjective.fullObjective.priorityStructure?.successMetrics && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Success Metrics
                          </label>
                          <div className="bg-green-50 rounded-lg p-4">
                            <ul className="space-y-2">
                              {selectedObjective.fullObjective.priorityStructure.successMetrics.map((metric: string, i: number) => (
                                <li key={i} className="text-sm text-gray-700 flex items-start gap-3">
                                  <span className="text-green-600 font-bold mt-0.5 flex-shrink-0">•</span>
                                  <span className="flex-1">{metric}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                      
                      {/* Legacy Enhanced Format */}
                      {!selectedObjective.fullObjective.priorityStructure && selectedObjective.fullObjective.metric && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Success Metric
                          </label>
                          <div className="bg-gray-50 rounded-lg p-3">
                            <p className="text-sm text-gray-700">{selectedObjective.fullObjective.metric}</p>
                          </div>
                        </div>
                      )}
                      
                      {/* Dependencies */}
                      {selectedObjective.fullObjective.dependencies && selectedObjective.fullObjective.dependencies.length > 0 && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Dependencies
                          </label>
                          <div className="bg-orange-50 rounded-lg p-3">
                            <ul className="space-y-1">
                              {selectedObjective.fullObjective.dependencies.map((dep: string, i: number) => (
                                <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                                  <span className="text-orange-600 mt-0.5 flex-shrink-0">•</span>
                                  <span>{dep}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Approval Section */}
                  <div className="border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-gray-900">Approval Status</h3>
                        <p className="text-sm text-gray-600">
                          {selectedObjective.isApproved 
                            ? "This objective has been approved" 
                            : "Click 'Approve' once you're satisfied with this objective"
                          }
                        </p>
                      </div>
                      <Button
                        onClick={() => handleApprovalToggle(selectedObjective.id)}
                        className={cn(
                          "min-w-24",
                          selectedObjective.isApproved
                            ? "bg-green-600 hover:bg-green-700 text-white"
                            : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                        )}
                      >
                        {selectedObjective.isApproved ? (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Approved
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4 mr-2" />
                            Approve
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Select an objective from the left panel to review</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between items-center pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Previous Step
        </Button>
        
        <div className="flex items-center gap-4">
          <div className="text-sm text-gray-600">
            {allObjectivesApproved 
              ? "All objectives approved - ready to continue" 
              : `${objectives.filter(obj => obj.isApproved).length}/${objectives.length} objectives approved`
            }
          </div>
          <Button
            onClick={handleProceed}
            disabled={!allObjectivesApproved || isLoading}
            className={cn(
              "min-w-32",
              allObjectivesApproved 
                ? "bg-green-600 hover:bg-green-700" 
                : "bg-gray-300 cursor-not-allowed"
            )}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                Continue to Next Step
                <CheckSquare className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
