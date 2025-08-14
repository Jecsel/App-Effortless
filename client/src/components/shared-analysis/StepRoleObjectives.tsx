// Step 4: Role Objectives Review Dashboard - Side-by-Side Interface
import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, Clock, Edit3, Save, X, Target, CheckSquare, Loader2, AlertCircle, RefreshCw, Plus } from 'lucide-react';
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
  const [editingResponsibilities, setEditingResponsibilities] = useState<string[]>([]);
  const [editingMetrics, setEditingMetrics] = useState<string[]>([]);
  
  // Error and loading states
  const [isLoadingObjectives, setIsLoadingObjectives] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  
  // Refs for debouncing and cleanup
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);
  const hasAttemptedFetchRef = useRef(false);
  const lastFetchTimeRef = useRef<number>(0);
  
  // Global coordination key for cross-tab coordination
  const coordinationKey = `step4-fetch-${shareToken}`;
  const RATE_LIMIT_MS = 2000; // Reduced to 2 seconds for better navigation experience

  // Cleanup effect
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, []);

  // Load cached data immediately on mount for better navigation experience
  useEffect(() => {
    if (!shareToken) return;
    
    try {
      const cached = localStorage.getItem(`step4-cache-${shareToken}`);
      if (cached) {
        const cacheData = JSON.parse(cached);
        if (cacheData.objectives && cacheData.objectives.length > 0 && cacheData.shareToken === shareToken) {
          console.log('📋 Loading cached objectives for navigation');
          setObjectives(cacheData.objectives);
          if (cacheData.objectives.length > 0 && selectedObjectiveId === null) {
            setSelectedObjectiveId(cacheData.objectives[0].id);
          }
        }
      }
    } catch (error) {
      console.warn('Failed to load cached objectives:', error);
    }
  }, [shareToken, selectedObjectiveId]);

  // Cross-tab coordination helper functions
  const getLastFetchTime = () => {
    try {
      const stored = localStorage.getItem(coordinationKey);
      return stored ? parseInt(stored, 10) : 0;
    } catch {
      return 0;
    }
  };

  const setLastFetchTime = (time: number) => {
    try {
      localStorage.setItem(coordinationKey, time.toString());
    } catch {
      // Ignore localStorage errors
    }
  };

  // Debounced fetch function with cross-tab coordination and rate limiting
  const debouncedFetchObjectives = useCallback(async (delay = 0) => {
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }

    fetchTimeoutRef.current = setTimeout(async () => {
      if (!isMountedRef.current || !shareToken) return;
      
      // Cross-tab rate limiting - check if another tab recently made a request
      const now = Date.now();
      const lastFetchTime = getLastFetchTime();
      const timeSinceLastFetch = now - lastFetchTime;
      
      // Allow immediate fetch if no objectives are currently loaded (navigation case)
      const hasObjectives = objectives.length > 0;
      
      if (!hasObjectives) {
        console.log('🔄 No objectives loaded - bypassing rate limit for navigation');
      } else if (timeSinceLastFetch < RATE_LIMIT_MS && lastFetchTime > lastFetchTimeRef.current) {
        console.log(`⏱️ Rate limited: ${RATE_LIMIT_MS - timeSinceLastFetch}ms remaining, skipping fetch`);
        return;
      } else if (timeSinceLastFetch < RATE_LIMIT_MS && lastFetchTimeRef.current === lastFetchTime) {
        console.log(`⏱️ Personal rate limit: ${RATE_LIMIT_MS - timeSinceLastFetch}ms remaining`);
        return;
      }
      
      // Update coordination timestamp before making request
      setLastFetchTime(now);
      lastFetchTimeRef.current = now;
      
      setIsLoadingObjectives(true);
      setError(null);
      
      try {
        console.log('🔄 Fetching objectives from API (rate limited)...');
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
        
        if (!isMountedRef.current) return;
        
        if (response.ok) {
          const data = await response.json();
          console.log('📥 API response for step 4:', data);
          
          // Check for saved objectives first (includes approval status), then fall back to enhanced objectives
          const savedObjectives = data.coreObjectives || [];
          const enhancedObjectives = data.metadata?.enhancedObjectives || [];
          const objectivesSource = savedObjectives.length > 0 ? savedObjectives : enhancedObjectives;
          
          console.log('📊 Objectives sources:', { 
            savedObjectivesCount: savedObjectives.length, 
            enhancedObjectivesCount: enhancedObjectives.length,
            usingSource: savedObjectives.length > 0 ? 'saved' : 'enhanced'
          });
          
          if (objectivesSource?.length > 0) {
            // Fetch approval status separately
            let approvals: boolean[] = [];
            try {
              const approvalResponse = await fetch(`/api/shared-workflow/${shareToken}/step/4/approval-status`);
              if (approvalResponse.ok) {
                const approvalData = await approvalResponse.json();
                approvals = approvalData.approvals || [];
                console.log('✅ Fetched approval status:', approvals);
              }
            } catch (err) {
              console.warn('Failed to fetch approval status:', err);
            }
            
            const reviewableObjectives = objectivesSource.map((obj: any, index: number) => {
              const text = typeof obj === 'string' ? obj : obj.objective || obj;
              const isApproved = approvals[index] || false;
              console.log(`📝 Loading objective ${index}:`, { text: text.substring(0, 50), isApproved });
              return {
                id: index,
                text,
                originalText: text,
                isApproved,
                isEditing: false,
                hasChanges: false,
                fullObjective: typeof obj === 'object' ? obj : null,
              };
            });
            
            setObjectives(reviewableObjectives);
            if (reviewableObjectives.length > 0 && selectedObjectiveId === null) {
              setSelectedObjectiveId(reviewableObjectives[0].id);
            }
            
            // Cache successful results for other tabs
            try {
              const cacheData = {
                objectives: reviewableObjectives,
                timestamp: Date.now(),
                shareToken
              };
              localStorage.setItem(`step4-cache-${shareToken}`, JSON.stringify(cacheData));
            } catch (e) {
              // Ignore cache errors
            }
            
            setRetryCount(0);
            console.log('✅ Loaded objectives from API and cached:', reviewableObjectives.length);
          } else {
            console.log('❌ No objectives found in API response');
            if (retryCount < 2) {
              setRetryCount(prev => prev + 1);
              setTimeout(() => debouncedFetchObjectives(Math.pow(2, retryCount) * 2000), 1000);
            } else {
              setError('No objectives found in the analysis data');
            }
          }
        } else {
          throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch objectives';
        console.error('❌ Failed to fetch objectives from API:', errorMessage);
        
        if (retryCount < 2) { // Reduced retry attempts
          setRetryCount(prev => prev + 1);
          const backoffDelay = Math.pow(2, retryCount) * 2000; // Increased backoff delay
          console.log(`🔄 Retrying in ${backoffDelay}ms (attempt ${retryCount + 1}/2)`);
          setTimeout(() => debouncedFetchObjectives(backoffDelay), 1000);
        } else {
          setError(errorMessage);
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoadingObjectives(false);
        }
      }
    }, delay);
  }, [shareToken, retryCount, coordinationKey]);

  // Global session coordination for complete prevention of duplicate initialization
  const sessionKey = `step4-init-${shareToken}`;
  const componentInstanceId = useRef(Math.random().toString(36).substr(2, 9));

  // Initialize objectives from initial data or API (with session-wide coordination)
  useEffect(() => {
    // Check if this workflow has already been initialized in this browser session
    const sessionInitialized = sessionStorage.getItem(sessionKey);
    if (sessionInitialized && hasAttemptedFetchRef.current) {
      console.log('🚫 Step 4 already initialized in this session, skipping');
      return;
    }

    if (hasAttemptedFetchRef.current) return;
    hasAttemptedFetchRef.current = true;

    // Mark this session as initialized
    sessionStorage.setItem(sessionKey, componentInstanceId.current);

    console.log(`🔍 StepRoleObjectives initializing [${componentInstanceId.current}]...`);
    
    if (shareToken) {
      // Additional check - only fetch if we haven't fetched recently across all tabs
      const lastFetch = getLastFetchTime();
      const timeSinceLastFetch = Date.now() - lastFetch;
      
      if (timeSinceLastFetch < RATE_LIMIT_MS) {
        console.log(`⏭️ Skipping fetch, too recent: ${timeSinceLastFetch}ms ago`);
        // Try to load from localStorage cache if available
        const cachedData = localStorage.getItem(`step4-cache-${shareToken}`);
        if (cachedData) {
          try {
            const parsed = JSON.parse(cachedData);
            if (parsed.objectives && parsed.timestamp > Date.now() - 30000) { // 30 second cache
              console.log('📦 Using cached objectives data');
              setObjectives(parsed.objectives);
              if (parsed.objectives.length > 0) {
                setSelectedObjectiveId(parsed.objectives[0].id);
              }
              return;
            }
          } catch (e) {
            // Ignore cache errors
          }
        }
        return;
      }
      
      console.log(`🔑 shareToken available, fetching from API [${componentInstanceId.current}]...`);
      debouncedFetchObjectives();
    } else if (initialData?.coreObjectives && initialData.coreObjectives.length > 0) {
      console.log('✅ Using coreObjectives from initialData (no shareToken):', initialData.coreObjectives);
      const reviewableObjectives = initialData.coreObjectives.map((obj, index) => {
        const text = typeof obj === 'string' ? obj : obj.objective;
        const isApproved = typeof obj === 'object' ? (obj.isApproved || false) : false;
        return {
          id: index,
          text,
          originalText: text,
          isApproved,
          isEditing: false,
          hasChanges: false,
          fullObjective: typeof obj === 'object' ? obj : null,
        };
      });
      setObjectives(reviewableObjectives);
      if (reviewableObjectives.length > 0) {
        setSelectedObjectiveId(reviewableObjectives[0].id);
      }
    } else {
      console.log('❌ No objectives source available');
      setError('No objectives found. Please ensure the previous analysis steps are completed.');
    }
  }, [shareToken, debouncedFetchObjectives, sessionKey]);

  // Track if autosave should be enabled (after initial load)
  const [autosaveEnabled, setAutosaveEnabled] = useState(false);
  
  // Enable autosave after initial objectives are loaded
  useEffect(() => {
    if (objectives.length > 0 && !autosaveEnabled) {
      console.log('✅ Enabling autosave - objectives loaded');
      setAutosaveEnabled(true);
    }
  }, [objectives.length, autosaveEnabled]);
  
  // Auto-save changes
  useEffect(() => {
    // Skip autosave if not enabled yet
    if (!autosaveEnabled) {
      console.log('⏭️ Skipping autosave - not enabled yet');
      return;
    }
    
    if (objectives.length === 0) {
      console.log('⏭️ Skipping autosave - no objectives');
      return;
    }
    
    // Only save objective text/content, not approval status (tracked separately)
    const coreObjectivesData = objectives.map(obj => obj.text);
    
    console.log('💾 Auto-saving objective text (approval status tracked separately):', coreObjectivesData.map(o => o.substring(0, 50)));
    
    const formData = {
      coreObjectives: coreObjectivesData,
      keyTasks: initialData?.keyTasks || [], // Keep existing key tasks unchanged
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      console.log('✅ Validation passed, calling onDataChange with:', JSON.stringify(validData.data, null, 2));
      onDataChange(validData.data);
    } else {
      console.error('❌ Validation failed:', validData.error);
    }
  }, [objectives, onDataChange, autosaveEnabled]);

  // State management functions
  const selectedObjective = objectives.find(obj => obj.id === selectedObjectiveId);
  const allObjectivesApproved = objectives.length > 0 && objectives.every(obj => obj.isApproved);

  // Manual retry function
  const handleRetry = useCallback(() => {
    setError(null);
    setRetryCount(0);
    hasAttemptedFetchRef.current = false;
    debouncedFetchObjectives();
  }, [debouncedFetchObjectives]);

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
      
      // Initialize editing arrays for responsibilities and metrics
      const responsibilities = selectedObjective.fullObjective?.priorityStructure?.coreResponsibilities || [];
      const metrics = selectedObjective.fullObjective?.priorityStructure?.successMetrics || [];
      
      setEditingResponsibilities([...responsibilities]);
      setEditingMetrics([...metrics]);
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
                hasChanges: editingText.trim() !== obj.originalText,
                fullObjective: obj.fullObjective ? {
                  ...obj.fullObjective,
                  priorityStructure: {
                    ...obj.fullObjective.priorityStructure,
                    coreResponsibilities: editingResponsibilities.filter(r => r.trim()),
                    successMetrics: editingMetrics.filter(m => m.trim())
                  }
                } : obj.fullObjective
              }
            : obj
        )
      );
      setEditingResponsibilities([]);
      setEditingMetrics([]);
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
      setEditingResponsibilities([]);
      setEditingMetrics([]);
    }
  };

  // Helper functions for editing arrays
  const updateResponsibility = (index: number, value: string) => {
    setEditingResponsibilities(prev => prev.map((item, i) => i === index ? value : item));
  };

  const addResponsibility = () => {
    setEditingResponsibilities(prev => [...prev, '']);
  };

  const removeResponsibility = (index: number) => {
    setEditingResponsibilities(prev => prev.filter((_, i) => i !== index));
  };

  const updateMetric = (index: number, value: string) => {
    setEditingMetrics(prev => prev.map((item, i) => i === index ? value : item));
  };

  const addMetric = () => {
    setEditingMetrics(prev => [...prev, '']);
  };

  const removeMetric = (index: number) => {
    setEditingMetrics(prev => prev.filter((_, i) => i !== index));
  };

  // Handle approval toggle using dedicated endpoints
  const handleApprovalToggle = async (id: number) => {
    console.log(`🔄 Toggling approval for objective ${id}`);
    
    const objective = objectives.find(obj => obj.id === id);
    if (!objective) return;
    
    const isCurrentlyApproved = objective.isApproved;
    const endpoint = isCurrentlyApproved ? 'unapprove' : 'approve';
    
    // Optimistically update UI
    setObjectives(prev => prev.map(obj => 
      obj.id === id
        ? { ...obj, isApproved: !obj.isApproved }
        : obj
    ));
    
    try {
      const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/${endpoint}/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to ${endpoint} objective`);
      }
      
      const result = await response.json();
      console.log(`✅ Successfully ${isCurrentlyApproved ? 'unapproved' : 'approved'} objective ${id}`);
      
      // Update with server response to ensure consistency
      if (result.approvals) {
        setObjectives(prev => prev.map((obj, idx) => ({
          ...obj,
          isApproved: result.approvals[idx] || false
        })));
      }
    } catch (error) {
      console.error(`❌ Failed to ${endpoint} objective:`, error);
      // Revert optimistic update on error
      setObjectives(prev => prev.map(obj => 
        obj.id === id
          ? { ...obj, isApproved: isCurrentlyApproved }
          : obj
      ));
    }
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

  // Loading state
  if (isLoadingObjectives && objectives.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-4">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
          <div className="flex items-center justify-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-gray-600">Loading objectives...</p>
          </div>
        </div>
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>{error}</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRetry}
              disabled={isLoadingObjectives}
            >
              {isLoadingObjectives ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Retry
            </Button>
          </AlertDescription>
        </Alert>
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  // No objectives found state
  if (objectives.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
          <p className="text-gray-600">No objectives found. Please ensure the previous analysis steps are completed.</p>
        </div>
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
          {shareToken && (
            <Button variant="outline" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry Loading
            </Button>
          )}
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
                        className="min-h-32 resize-y"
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
                      {(selectedObjective.fullObjective.priorityStructure?.coreResponsibilities || selectedObjective.isEditing) && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Core Responsibilities
                          </label>
                          {selectedObjective.isEditing ? (
                            <div className="space-y-2">
                              {editingResponsibilities.map((responsibility, i) => (
                                <div key={i} className="flex items-center gap-2">
                                  <Textarea
                                    value={responsibility}
                                    onChange={(e) => updateResponsibility(i, e.target.value)}
                                    placeholder="Enter core responsibility..."
                                    className="flex-1 min-h-32 resize-y"
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => removeResponsibility(i)}
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    <X className="w-4 h-4" />
                                  </Button>
                                </div>
                              ))}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={addResponsibility}
                                className="w-full"
                              >
                                <Plus className="w-4 h-4 mr-2" />
                                Add Responsibility
                              </Button>
                            </div>
                          ) : (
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
                          )}
                        </div>
                      )}
                      
                      {/* Success Metrics */}
                      {(selectedObjective.fullObjective.priorityStructure?.successMetrics || selectedObjective.isEditing) && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Success Metrics
                          </label>
                          {selectedObjective.isEditing ? (
                            <div className="space-y-2">
                              {editingMetrics.map((metric, i) => (
                                <div key={i} className="flex items-center gap-2">
                                  <Textarea
                                    value={metric}
                                    onChange={(e) => updateMetric(i, e.target.value)}
                                    placeholder="Enter success metric..."
                                    className="flex-1 min-h-32 resize-y"
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => removeMetric(i)}
                                    className="text-red-600 hover:text-red-700"
                                  >
                                    <X className="w-4 h-4" />
                                  </Button>
                                </div>
                              ))}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={addMetric}
                                className="w-full"
                              >
                                <Plus className="w-4 h-4 mr-2" />
                                Add Success Metric
                              </Button>
                            </div>
                          ) : (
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
                          )}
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
