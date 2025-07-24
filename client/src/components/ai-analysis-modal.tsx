import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface AIAnalysisModalProps {
  isOpen: boolean;
  meetingTitle: string;
  meetingId: number;
  onClose: () => void;
}

interface AnalysisResult {
  currentChallenges?: {
    challenges: string[];
    confidenceScore: number;
  };
  companyValues?: {
    values: string[];
    confidenceScore: number;
  };
  roleSpecifications?: {
    coreOutcomes: string[];
    kpis: string[];
    confidenceScore: number;
  };
  jobDescription?: {
    primaryResponsibilities: string[];
    requiredQualifications: string[];
    confidenceScore: number;
  };
  talentProfile?: {
    technicalSkills: Array<{skill: string; proficiencyLevel: string}>;
    personalityTraits: string[];
    confidenceScore: number;
  };
  overallConfidence?: number;
}

interface StreamingProgress {
  step: string;
  progress: number;
  details?: string;
}

export function AIAnalysisModal({ isOpen, meetingTitle, meetingId, onClose }: AIAnalysisModalProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [streamingProgress, setStreamingProgress] = useState<StreamingProgress | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedAnalysis, setEditedAnalysis] = useState<AnalysisResult | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // WebSocket for real-time progress (disabled for debugging)
  // const { lastMessage } = useWebSocket(`ws://localhost:5000`);

  // Check for existing analysis
  const { data: existingAnalysis } = useQuery({
    queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis'],
    enabled: isOpen && !isAnalyzing
  });

  // Analysis mutation
  const analyzeMutation = useMutation({
    mutationFn: () => {
      console.log('🚀 Starting analysis for meeting:', meetingId);
      return apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze`, {
        method: 'POST',
        data: {}
      });
    },
    onSuccess: (data) => {
      console.log('✅ Analysis successful, received data:', data);
      console.log('📊 Data type:', typeof data, 'Keys:', Object.keys(data || {}));
      
      // Extract the analysis from the wrapped response
      const analysisData = data?.analysis || data;
      console.log('🔧 Extracted analysis data:', analysisData);
      console.log('🔧 Analysis data keys:', analysisData ? Object.keys(analysisData) : 'none');
      
      setAnalysis(analysisData);
      setIsAnalyzing(false);
      setStreamingProgress(null);
      
      // Invalidate and refetch the analysis query to refresh the modal
      queryClient.invalidateQueries({
        queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis']
      });
      
      toast({
        title: "Analysis Complete",
        description: "Meeting analysis has been updated successfully."
      });
    },
    onError: (error) => {
      console.error('❌ Analysis failed:', error);
      console.error('🔍 Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      setIsAnalyzing(false);
      setStreamingProgress(null);
    }
  });

  // Handle WebSocket messages for progress updates (disabled for debugging)
  // useEffect(() => {
  //   if (lastMessage) {
  //     try {
  //       const data = JSON.parse(lastMessage.data);
  //       if (data.type === 'analysis-progress' && data.meetingId === meetingId) {
  //         setStreamingProgress({
  //           step: data.step,
  //           progress: data.progress,
  //           details: data.details
  //         });
  //       }
  //     } catch (error) {
  //       // Ignore invalid JSON
  //     }
  //   }
  // }, [lastMessage, meetingId]);

  useEffect(() => {
    console.log('📥 Existing analysis check:', { 
      existingAnalysis: !!existingAnalysis, 
      meetingId,
      analysisKeys: existingAnalysis ? Object.keys(existingAnalysis) : 'none'
    });
    if (existingAnalysis) {
      console.log('✅ Setting existing analysis:', existingAnalysis);
      setAnalysis(existingAnalysis);
      setEditedAnalysis(existingAnalysis);
    }
  }, [existingAnalysis, meetingId]);

  // Save analysis mutation
  const saveAnalysisMutation = useMutation({
    mutationFn: (updatedAnalysis: AnalysisResult) => {
      console.log('💾 Saving updated analysis:', updatedAnalysis);
      return apiRequest(`/api/sales-analysis/meetings/${meetingId}/update`, {
        method: 'PUT',
        data: updatedAnalysis
      });
    },
    onSuccess: () => {
      console.log('✅ Analysis saved successfully');
      setAnalysis(editedAnalysis);
      setIsEditing(false);
    },
    onError: (error) => {
      console.error('❌ Failed to save analysis:', error);
    }
  });

  // Mutation to create share link
  const createShareLinkMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`/api/share-analysis/meetings/${meetingId}/share`, {
        method: 'POST',
        data: { expiresInDays: 30 }
      });
      return response;
    },
    onSuccess: (data) => {
      setShareUrl(data.shareUrl);
      setShowShareDialog(true);
      toast({
        title: "Share link created",
        description: "Analysis link is ready to share"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to create share link",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  // Function to copy share URL to clipboard
  const copyShareUrl = async () => {
    if (shareUrl) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast({
          title: "Link copied",
          description: "Share link copied to clipboard"
        });
      } catch (error) {
        toast({
          title: "Failed to copy",
          description: "Please copy the link manually",
          variant: "destructive"
        });
      }
    }
  };

  if (!isOpen) return null;

  const handleAnalyze = () => {
    console.log('🎯 handleAnalyze called for meeting:', meetingId);
    console.log('📊 Current state:', { isAnalyzing, analysis: !!analysis });
    setIsAnalyzing(true);
    setAnalysis(null);
    setStreamingProgress({ step: 'Initializing analysis...', progress: 0 });
    console.log('📤 Triggering mutation...');
    analyzeMutation.mutate();
  };

  const ConfidenceBar = ({ score }: { score: number }) => {
    const percentage = score > 1 ? score : score * 100;
    const color = percentage >= 80 ? 'bg-green-500' : percentage >= 60 ? 'bg-yellow-500' : 'bg-red-500';
    
    return (
      <div className="flex items-center gap-2">
        <div className="w-16 bg-gray-200 rounded-full h-2">
          <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(percentage, 100)}%` }} />
        </div>
        <span className="text-sm font-medium">{Math.round(percentage)}%</span>
      </div>
    );
  };

  const EditableList = ({ 
    items, 
    onUpdate, 
    color = "blue" 
  }: { 
    items: string[]; 
    onUpdate: (newItems: string[]) => void;
    color?: string;
  }) => {
    const [newItem, setNewItem] = useState('');
    
    const addItem = () => {
      if (newItem.trim()) {
        onUpdate([...items, newItem.trim()]);
        setNewItem('');
      }
    };
    
    const removeItem = (index: number) => {
      onUpdate(items.filter((_, i) => i !== index));
    };
    
    const updateItem = (index: number, value: string) => {
      const updated = [...items];
      updated[index] = value;
      onUpdate(updated);
    };

    return (
      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="flex items-start gap-2">
            <span className={`text-${color}-500 mt-1`}>•</span>
            {isEditing ? (
              <div className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => updateItem(index, e.target.value)}
                  className="flex-1 px-2 py-1 border rounded text-sm"
                />
                <button
                  onClick={() => removeItem(index)}
                  className="text-red-500 hover:text-red-700 text-sm"
                >
                  ×
                </button>
              </div>
            ) : (
              <span className="text-sm">{item}</span>
            )}
          </div>
        ))}
        {isEditing && (
          <div className="flex gap-2">
            <span className={`text-${color}-500 mt-1`}>•</span>
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addItem()}
              placeholder="Add new item..."
              className="flex-1 px-2 py-1 border rounded text-sm"
            />
            <button
              onClick={addItem}
              className="text-green-500 hover:text-green-700 text-sm"
            >
              +
            </button>
          </div>
        )}
      </div>
    );
  };

  const handleSave = () => {
    if (editedAnalysis) {
      saveAnalysisMutation.mutate(editedAnalysis);
    }
  };

  const handleCancel = () => {
    setEditedAnalysis(analysis);
    setIsEditing(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            AI Sales Analysis
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="mb-4">
          <h3 className="font-medium text-lg">Meeting: {meetingTitle}</h3>
          <p className="text-sm text-gray-600">Meeting ID: {meetingId}</p>
        </div>

        {/* Progress Section */}
        {isAnalyzing && streamingProgress && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <h4 className="font-medium mb-2">Analysis Progress</h4>
            <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                style={{ width: `${streamingProgress.progress}%` }}
              />
            </div>
            <div className="flex justify-between text-sm">
              <span>{streamingProgress.progress}% Complete</span>
              <span className="text-gray-500">{streamingProgress.step}</span>
            </div>
            {streamingProgress.details && (
              <p className="text-sm text-gray-600 mt-2 italic">{streamingProgress.details}</p>
            )}
          </div>
        )}

        {/* Analysis Results */}
        {(analysis || editedAnalysis) ? (
          <div className="space-y-6">
            {/* Edit Controls */}
            {analysis && !isAnalyzing && (
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <span className="text-sm font-medium">
                  {isEditing ? 'Editing Analysis' : 'Analysis Results'}
                </span>
                <div className="flex gap-2">
                  {!isEditing ? (
                    <>
                      <button
                        onClick={() => createShareLinkMutation.mutate()}
                        disabled={createShareLinkMutation.isPending}
                        className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50 flex items-center gap-1"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                        </svg>
                        {createShareLinkMutation.isPending ? 'Creating...' : 'Share'}
                      </button>
                      <button
                        onClick={() => setIsEditing(true)}
                        className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                      >
                        Edit
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={handleCancel}
                        className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSave}
                        disabled={saveAnalysisMutation.isPending}
                        className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                      >
                        {saveAnalysisMutation.isPending ? 'Saving...' : 'Save'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-6">
              {/* Current Challenges */}
              {(analysis?.currentChallenges || editedAnalysis?.currentChallenges) && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Current Challenges</h4>
                    <ConfidenceBar score={
                      (isEditing ? editedAnalysis : analysis)?.currentChallenges?.confidenceScore || 0
                    } />
                  </div>
                  <EditableList
                    items={(isEditing ? editedAnalysis : analysis)?.currentChallenges?.challenges || []}
                    onUpdate={(newChallenges) => {
                      if (editedAnalysis?.currentChallenges) {
                        setEditedAnalysis({
                          ...editedAnalysis,
                          currentChallenges: {
                            ...editedAnalysis.currentChallenges,
                            challenges: newChallenges
                          }
                        });
                      }
                    }}
                    color="red"
                  />
                </div>
              )}

              {/* Company Values */}
              {(analysis?.companyValues || editedAnalysis?.companyValues) && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Company Values</h4>
                    <ConfidenceBar score={
                      (isEditing ? editedAnalysis : analysis)?.companyValues?.confidenceScore || 0
                    } />
                  </div>
                  <EditableList
                    items={(isEditing ? editedAnalysis : analysis)?.companyValues?.values || []}
                    onUpdate={(newValues) => {
                      if (editedAnalysis?.companyValues) {
                        setEditedAnalysis({
                          ...editedAnalysis,
                          companyValues: {
                            ...editedAnalysis.companyValues,
                            values: newValues
                          }
                        });
                      }
                    }}
                    color="blue"
                  />
                </div>
              )}

              {/* Role Specifications */}
              {(analysis?.roleSpecifications || editedAnalysis?.roleSpecifications) && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Role Specifications</h4>
                    <ConfidenceBar score={
                      (isEditing ? editedAnalysis : analysis)?.roleSpecifications?.confidenceScore || 0
                    } />
                  </div>
                  <div className="text-sm space-y-3">
                    <div>
                      <span className="font-medium">Core Outcomes:</span>
                      <div className="mt-1">
                        <EditableList
                          items={(isEditing ? editedAnalysis : analysis)?.roleSpecifications?.coreOutcomes || []}
                          onUpdate={(newOutcomes) => {
                            if (editedAnalysis?.roleSpecifications) {
                              setEditedAnalysis({
                                ...editedAnalysis,
                                roleSpecifications: {
                                  ...editedAnalysis.roleSpecifications,
                                  coreOutcomes: newOutcomes
                                }
                              });
                            }
                          }}
                          color="green"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">KPIs:</span>
                      <div className="mt-1">
                        <EditableList
                          items={(isEditing ? editedAnalysis : analysis)?.roleSpecifications?.kpis || []}
                          onUpdate={(newKpis) => {
                            if (editedAnalysis?.roleSpecifications) {
                              setEditedAnalysis({
                                ...editedAnalysis,
                                roleSpecifications: {
                                  ...editedAnalysis.roleSpecifications,
                                  kpis: newKpis
                                }
                              });
                            }
                          }}
                          color="purple"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Talent Profile */}
              {(analysis?.talentProfile || editedAnalysis?.talentProfile) && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Talent Profile</h4>
                    <ConfidenceBar score={
                      (isEditing ? editedAnalysis : analysis)?.talentProfile?.confidenceScore || 0
                    } />
                  </div>
                  <div className="text-sm space-y-3">
                    <div>
                      <span className="font-medium">Technical Skills:</span>
                      <div className="mt-1">
                        <EditableList
                          items={(isEditing ? editedAnalysis : analysis)?.talentProfile?.technicalSkills?.map(
                            skill => `${skill.skill} (${skill.proficiencyLevel})`
                          ) || []}
                          onUpdate={(newSkills) => {
                            const parsedSkills = newSkills.map(skillStr => {
                              const match = skillStr.match(/^(.+?)\s*\((.+?)\)$/);
                              return match 
                                ? { skill: match[1].trim(), proficiencyLevel: match[2].trim() }
                                : { skill: skillStr, proficiencyLevel: 'Intermediate' };
                            });
                            if (editedAnalysis?.talentProfile) {
                              setEditedAnalysis({
                                ...editedAnalysis,
                                talentProfile: {
                                  ...editedAnalysis.talentProfile,
                                  technicalSkills: parsedSkills
                                }
                              });
                            }
                          }}
                          color="indigo"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">Personality Traits:</span>
                      <div className="mt-1">
                        <EditableList
                          items={(isEditing ? editedAnalysis : analysis)?.talentProfile?.personalityTraits || []}
                          onUpdate={(newTraits) => {
                            if (editedAnalysis?.talentProfile) {
                              setEditedAnalysis({
                                ...editedAnalysis,
                                talentProfile: {
                                  ...editedAnalysis.talentProfile,
                                  personalityTraits: newTraits
                                }
                              });
                            }
                          }}
                          color="orange"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Overall Confidence */}
            {analysis?.overallConfidence && (
              <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div className="flex justify-between items-center">
                  <h4 className="font-medium">Overall Analysis Confidence</h4>
                  <ConfidenceBar score={analysis.overallConfidence} />
                </div>
              </div>
            )}
          </div>
        ) : !isAnalyzing ? (
          <div className="text-center py-8">
            <p className="text-gray-600 mb-4">
              No analysis available yet. Start AI analysis to extract business insights.
            </p>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg mb-4">
              <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">AI Analysis Features</h4>
              <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                <li>• TradieVA Strategy Session Analysis</li>
                <li>• Business Intelligence Extraction</li>
                <li>• Current Challenges Identification</li>
                <li>• Company Values & Culture Assessment</li>
                <li>• Role Specifications & KPIs</li>
                <li>• Talent Profile Generation</li>
              </ul>
            </div>
          </div>
        ) : null}

        {/* Action Buttons */}
        <div className="flex justify-between pt-6 border-t">
          <button 
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
          >
            Close
          </button>
          {!analysis && !isAnalyzing && (
            <button 
              onClick={handleAnalyze}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              Start AI Analysis
            </button>
          )}
          {analysis && !isEditing && (
            <button 
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2 disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Re-analyze
            </button>
          )}
        </div>
      </div>
      
      {/* Share Dialog */}
      {showShareDialog && (
        <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                </svg>
                Share Analysis
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Share this analysis with others using the link below. The link will expire in 30 days.
              </p>
              
              {shareUrl && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 bg-gray-50 rounded border">
                    <input
                      type="text"
                      value={shareUrl}
                      readOnly
                      className="flex-1 bg-transparent text-sm border-none outline-none"
                    />
                    <Button
                      onClick={copyShareUrl}
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </Button>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setShowShareDialog(false)}
                      variant="outline"
                      className="flex-1"
                    >
                      Close
                    </Button>
                    <Button
                      onClick={() => window.open(shareUrl, '_blank')}
                      className="flex-1"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Open
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}