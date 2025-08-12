import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { History, GitBranch, RotateCcw, Compare, Clock, Zap, User, Bot, AlertTriangle, CheckCircle } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

interface FieldVersion {
  id: number;
  versionNumber: number;
  globalVersionNumber: number;
  fieldValue: any;
  previousValue: any;
  changeType: 'initial' | 'ai-generated' | 'user-edited' | 'rollback' | 'auto-corrected';
  changeSource: 'ai-analysis' | 'user-input' | 'auto-save' | 'rollback' | 'import';
  changeDescription?: string;
  aiConfidence?: number;
  aiSourceQuotes?: Array<{
    quote: string;
    speaker: string;
    relevance: number;
  }>;
  qualityScore?: number;
  evidenceStrength?: number;
  createdAt: string;
  isActive: boolean;
  userFeedback?: 'approved' | 'rejected' | 'modified' | null;
}

interface FieldVersionHistoryProps {
  shareToken: string;
  fieldPath: string;
  fieldName: string;
  currentValue: any;
  onRollback?: (versionNumber: number) => void;
}

export function FieldVersionHistory({ 
  shareToken, 
  fieldPath, 
  fieldName, 
  currentValue,
  onRollback 
}: FieldVersionHistoryProps) {
  const queryClient = useQueryClient();
  const [selectedVersion, setSelectedVersion] = useState<FieldVersion | null>(null);
  const [compareVersions, setCompareVersions] = useState<{ from: FieldVersion | null, to: FieldVersion | null }>({
    from: null,
    to: null
  });

  // Fetch field history
  const { data: historyData, isLoading } = useQuery({
    queryKey: [`/api/field-version/${shareToken}/${encodeURIComponent(fieldPath)}/history`],
    enabled: !!shareToken && !!fieldPath,
  });

  const history: FieldVersion[] = historyData?.history || [];

  // Rollback mutation
  const rollbackMutation = useMutation({
    mutationFn: async ({ targetVersionNumber, reason }: { targetVersionNumber: number, reason?: string }) => {
      return apiRequest(`/api/field-version/${shareToken}/rollback-field`, {
        method: 'POST',
        body: {
          fieldPath,
          targetVersionNumber,
          reason
        }
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/field-version/${shareToken}`] });
      onRollback?.(data.field.restoredValue);
    }
  });

  const handleRollback = (version: FieldVersion) => {
    if (confirm(`Are you sure you want to rollback ${fieldName} to version ${version.versionNumber}?`)) {
      rollbackMutation.mutate({ 
        targetVersionNumber: version.versionNumber,
        reason: `Manual rollback to version ${version.versionNumber}` 
      });
    }
  };

  const getChangeIcon = (changeSource: string) => {
    switch (changeSource) {
      case 'ai-analysis': return <Bot className="h-4 w-4 text-blue-500" />;
      case 'user-input': return <User className="h-4 w-4 text-green-500" />;
      case 'auto-save': return <Clock className="h-4 w-4 text-orange-500" />;
      case 'rollback': return <RotateCcw className="h-4 w-4 text-purple-500" />;
      default: return <Zap className="h-4 w-4 text-gray-500" />;
    }
  };

  const getConfidenceBadge = (confidence?: number) => {
    if (!confidence && confidence !== 0) return null;
    
    const level = confidence >= 0.8 ? 'high' : confidence >= 0.5 ? 'medium' : 'low';
    const variant = level === 'high' ? 'default' : level === 'medium' ? 'secondary' : 'destructive';
    
    return (
      <Badge variant={variant} className="text-xs">
        {(confidence * 100).toFixed(0)}% confidence
      </Badge>
    );
  };

  const formatFieldValue = (value: any): string => {
    if (value === null || value === undefined) return 'Empty';
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.join(', ');
    return JSON.stringify(value, null, 2);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Field History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-muted-foreground">Loading history...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <History className="h-4 w-4" />
          Field History: {fieldName}
          <Badge variant="outline" className="ml-auto">
            {history.length} versions
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="timeline">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="compare">Compare</TabsTrigger>
            <TabsTrigger value="stats">Stats</TabsTrigger>
          </TabsList>

          <TabsContent value="timeline" className="mt-4">
            <ScrollArea className="h-96">
              <div className="space-y-3">
                {history.map((version, index) => (
                  <Card key={version.id} className={`border-l-4 ${version.isActive ? 'border-l-green-500' : 'border-l-gray-200'}`}>
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm">
                          {getChangeIcon(version.changeSource)}
                          <span className="font-medium">v{version.versionNumber}</span>
                          <span className="text-muted-foreground">
                            {formatDistanceToNow(new Date(version.createdAt), { addSuffix: true })}
                          </span>
                          {version.isActive && <Badge variant="default" className="text-xs">Current</Badge>}
                        </div>
                        
                        <div className="flex gap-1">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => setSelectedVersion(version)}
                            className="h-6 text-xs"
                          >
                            View
                          </Button>
                          {!version.isActive && (
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => handleRollback(version)}
                              disabled={rollbackMutation.isPending}
                              className="h-6 text-xs"
                            >
                              Restore
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 space-y-1">
                        <div className="text-xs text-muted-foreground">
                          {version.changeDescription || `${version.changeType} by ${version.changeSource}`}
                        </div>
                        
                        <div className="flex gap-2">
                          {getConfidenceBadge(version.aiConfidence)}
                          {version.qualityScore && (
                            <Badge variant="outline" className="text-xs">
                              Quality: {(version.qualityScore * 100).toFixed(0)}%
                            </Badge>
                          )}
                        </div>

                        <div className="text-xs bg-muted p-2 rounded mt-2 max-h-20 overflow-y-auto">
                          {formatFieldValue(version.fieldValue)}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="compare" className="mt-4">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">From Version</label>
                  <select 
                    className="w-full mt-1 p-2 border rounded"
                    value={compareVersions.from?.versionNumber || ''}
                    onChange={(e) => {
                      const version = history.find(v => v.versionNumber === parseInt(e.target.value));
                      setCompareVersions(prev => ({ ...prev, from: version || null }));
                    }}
                  >
                    <option value="">Select version</option>
                    {history.map(v => (
                      <option key={v.id} value={v.versionNumber}>
                        v{v.versionNumber} - {v.changeSource}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium">To Version</label>
                  <select 
                    className="w-full mt-1 p-2 border rounded"
                    value={compareVersions.to?.versionNumber || ''}
                    onChange={(e) => {
                      const version = history.find(v => v.versionNumber === parseInt(e.target.value));
                      setCompareVersions(prev => ({ ...prev, to: version || null }));
                    }}
                  >
                    <option value="">Select version</option>
                    {history.map(v => (
                      <option key={v.id} value={v.versionNumber}>
                        v{v.versionNumber} - {v.changeSource}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {compareVersions.from && compareVersions.to && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">
                      Comparison: v{compareVersions.from.versionNumber} → v{compareVersions.to.versionNumber}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="text-sm font-medium mb-2">v{compareVersions.from.versionNumber}</h4>
                        <div className="text-xs bg-muted p-2 rounded">
                          {formatFieldValue(compareVersions.from.fieldValue)}
                        </div>
                        {compareVersions.from.aiConfidence && (
                          <div className="mt-2">
                            {getConfidenceBadge(compareVersions.from.aiConfidence)}
                          </div>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-medium mb-2">v{compareVersions.to.versionNumber}</h4>
                        <div className="text-xs bg-muted p-2 rounded">
                          {formatFieldValue(compareVersions.to.fieldValue)}
                        </div>
                        {compareVersions.to.aiConfidence && (
                          <div className="mt-2">
                            {getConfidenceBadge(compareVersions.to.aiConfidence)}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="stats" className="mt-4">
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-3">
                  <div className="text-2xl font-bold">{history.length}</div>
                  <p className="text-xs text-muted-foreground">Total Versions</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3">
                  <div className="text-2xl font-bold">
                    {history.filter(v => v.changeSource === 'ai-analysis').length}
                  </div>
                  <p className="text-xs text-muted-foreground">AI Generated</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3">
                  <div className="text-2xl font-bold">
                    {history.filter(v => v.changeSource === 'user-input').length}
                  </div>
                  <p className="text-xs text-muted-foreground">User Edited</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-3">
                  <div className="text-2xl font-bold">
                    {history.filter(v => v.changeSource === 'rollback').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Rollbacks</p>
                </CardContent>
              </Card>
            </div>

            <div className="mt-4 space-y-2">
              <h4 className="text-sm font-medium">Average Confidence</h4>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-muted h-2 rounded">
                  <div 
                    className="bg-primary h-2 rounded transition-all"
                    style={{ 
                      width: `${(history.filter(v => v.aiConfidence).reduce((sum, v) => sum + (v.aiConfidence || 0), 0) / history.filter(v => v.aiConfidence).length) * 100 || 0}%` 
                    }}
                  />
                </div>
                <span className="text-xs text-muted-foreground">
                  {((history.filter(v => v.aiConfidence).reduce((sum, v) => sum + (v.aiConfidence || 0), 0) / history.filter(v => v.aiConfidence).length) * 100 || 0).toFixed(0)}%
                </span>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* Version Detail Dialog */}
      {selectedVersion && (
        <Dialog open={!!selectedVersion} onOpenChange={() => setSelectedVersion(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Version {selectedVersion.versionNumber} Details
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Source</label>
                  <div className="flex items-center gap-2 mt-1">
                    {getChangeIcon(selectedVersion.changeSource)}
                    <span className="text-sm">{selectedVersion.changeSource}</span>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium">Created</label>
                  <div className="text-sm mt-1">
                    {format(new Date(selectedVersion.createdAt), 'PPpp')}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium">Change Type</label>
                  <div className="text-sm mt-1">{selectedVersion.changeType}</div>
                </div>

                <div>
                  <label className="text-sm font-medium">Global Version</label>
                  <div className="text-sm mt-1">#{selectedVersion.globalVersionNumber}</div>
                </div>
              </div>

              <Separator />

              <div>
                <label className="text-sm font-medium">Field Value</label>
                <div className="mt-1 p-3 bg-muted rounded text-sm font-mono max-h-40 overflow-y-auto">
                  {formatFieldValue(selectedVersion.fieldValue)}
                </div>
              </div>

              {selectedVersion.aiSourceQuotes && selectedVersion.aiSourceQuotes.length > 0 && (
                <div>
                  <label className="text-sm font-medium">Supporting Evidence</label>
                  <div className="mt-1 space-y-2">
                    {selectedVersion.aiSourceQuotes.map((quote, index) => (
                      <div key={index} className="p-2 bg-muted rounded text-xs">
                        <div className="font-medium">{quote.speaker}:</div>
                        <div className="mt-1">"{quote.quote}"</div>
                        <div className="text-muted-foreground mt-1">
                          Relevance: {(quote.relevance * 100).toFixed(0)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                {!selectedVersion.isActive && (
                  <Button 
                    onClick={() => handleRollback(selectedVersion)}
                    disabled={rollbackMutation.isPending}
                    className="flex items-center gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Restore This Version
                  </Button>
                )}
                <Button variant="outline" onClick={() => setSelectedVersion(null)}>
                  Close
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

export default FieldVersionHistory;