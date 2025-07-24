import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useWebSocket } from '@/hooks/useWebSocket';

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

  // WebSocket for real-time progress (disabled for debugging)
  // const { lastMessage } = useWebSocket(`ws://localhost:5000`);

  // Check for existing analysis
  const { data: existingAnalysis } = useQuery({
    queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis'],
    enabled: isOpen && !isAnalyzing,
    onSuccess: (data) => {
      console.log('📥 Existing analysis query result:', data);
    },
    onError: (error) => {
      console.log('📥 Existing analysis query error:', error);
    }
  });

  // Analysis mutation
  const analyzeMutation = useMutation({
    mutationFn: () => {
      console.log('🚀 Starting analysis for meeting:', meetingId);
      return apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze`, {
        method: 'POST'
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
    }
  }, [existingAnalysis, meetingId]);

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
        {analysis ? (
          <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Current Challenges */}
              {analysis.currentChallenges && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Current Challenges</h4>
                    <ConfidenceBar score={analysis.currentChallenges.confidenceScore || 0} />
                  </div>
                  <ul className="text-sm space-y-1">
                    {analysis.currentChallenges.challenges.map((challenge, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="text-red-500 mt-1">•</span>
                        {challenge}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Company Values */}
              {analysis.companyValues && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Company Values</h4>
                    <ConfidenceBar score={analysis.companyValues.confidenceScore || 0} />
                  </div>
                  <ul className="text-sm space-y-1">
                    {analysis.companyValues.values.map((value, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="text-blue-500 mt-1">•</span>
                        {value}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Role Specifications */}
              {analysis.roleSpecifications && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Role Specifications</h4>
                    <ConfidenceBar score={analysis.roleSpecifications.confidenceScore || 0} />
                  </div>
                  <div className="text-sm space-y-2">
                    <div>
                      <span className="font-medium">Core Outcomes:</span>
                      <ul className="mt-1 space-y-1">
                        {analysis.roleSpecifications.coreOutcomes.map((outcome, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <span className="text-green-500 mt-1">•</span>
                            {outcome}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-medium">KPIs:</span>
                      <ul className="mt-1 space-y-1">
                        {analysis.roleSpecifications.kpis.map((kpi, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <span className="text-purple-500 mt-1">•</span>
                            {kpi}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Talent Profile */}
              {analysis.talentProfile && (
                <div className="p-4 border rounded-lg">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">Talent Profile</h4>
                    <ConfidenceBar score={analysis.talentProfile.confidenceScore || 0} />
                  </div>
                  <div className="text-sm space-y-2">
                    <div>
                      <span className="font-medium">Technical Skills:</span>
                      <ul className="mt-1 space-y-1">
                        {analysis.talentProfile.technicalSkills.map((skill, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <span className="text-indigo-500 mt-1">•</span>
                            {skill.skill} ({skill.proficiencyLevel})
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="font-medium">Personality Traits:</span>
                      <ul className="mt-1 space-y-1">
                        {analysis.talentProfile.personalityTraits.map((trait, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <span className="text-orange-500 mt-1">•</span>
                            {trait}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Overall Confidence */}
            {analysis.overallConfidence && (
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
          {analysis && (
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
    </div>
  );
}