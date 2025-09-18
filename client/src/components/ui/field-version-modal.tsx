import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Bot, User, Clock, RotateCcw, Zap, ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface FieldVersionModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareToken: string;
  fieldPath: string;
  fieldName: string;
  currentValue: string;
  onVersionRestored?: () => void;
}

interface FieldVersion {
  id: number;
  versionNumber: number;
  fieldValue: string;
  previousValue: string | null;
  changeSource: 'ai-analysis' | 'user-input' | 'auto-save' | 'rollback';
  changeDescription: string;
  aiConfidence?: number;
  aiSourceQuotes?: Array<{
    quote: string;
    speaker: string;
    relevance: number;
  }>;
  createdAt: string;
  isActive: boolean;
}

export function FieldVersionModal({
  isOpen,
  onClose,
  shareToken,
  fieldPath,
  fieldName,
  currentValue,
  onVersionRestored
}: FieldVersionModalProps) {
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const queryClient = useQueryClient();

  // Fetch field version history
  const { data: history, isLoading, error } = useQuery({
    queryKey: ['/api/simple-field-version', shareToken, fieldPath, 'history'],
    queryFn: async () => {
      const response = await apiRequest(`/api/simple-field-version/${shareToken}/${encodeURIComponent(fieldPath)}/history`);
      return response.history as FieldVersion[];
    },
    enabled: isOpen && !!shareToken && !!fieldPath
  });

  // Rollback mutation
  const rollbackMutation = useMutation({
    mutationFn: async (versionNumber: number) => {
      return apiRequest(`/api/simple-field-version/${shareToken}/${encodeURIComponent(fieldPath)}/rollback/${versionNumber}`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/simple-field-version'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shared-workflow'] });
      onVersionRestored?.();
      onClose();
    }
  });

  const getChangeIcon = (changeSource: string) => {
    switch (changeSource) {
      case 'ai-analysis': return <Bot className="h-4 w-4 text-blue-500" />;
      case 'user-input': return <User className="h-4 w-4 text-green-500" />;
      case 'auto-save': return <Clock className="h-4 w-4 text-orange-500" />;
      case 'rollback': return <RotateCcw className="h-4 w-4 text-purple-500" />;
      default: return <Zap className="h-4 w-4 text-gray-500" />;
    }
  };

  const getChangeLabel = (changeSource: string) => {
    switch (changeSource) {
      case 'ai-analysis': return 'AI Analysis';
      case 'user-input': return 'User Edit';
      case 'auto-save': return 'Auto-Save';
      case 'rollback': return 'Rollback';
      default: return 'System';
    }
  };

  const handleRestore = (versionNumber: number) => {
    if (confirm(`Are you sure you want to restore this field to version ${versionNumber}? This will create a new version with the restored content.`)) {
      rollbackMutation.mutate(versionNumber);
    }
  };

  const truncateText = (text: string, maxLength: number = 100) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Version History: {fieldName}
          </DialogTitle>
          <DialogDescription>
            View and restore previous versions of this field, including changes from AI analysis and user edits
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Version Timeline */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Version Timeline</h3>
              {history && (
                <Badge variant="outline" className="text-xs">
                  {history.length} versions
                </Badge>
              )}
            </div>

            <ScrollArea className="h-[400px] w-full border rounded">
              <div className="p-4 space-y-4">
                {isLoading && (
                  <div className="text-center py-8 text-muted-foreground">
                    Loading version history...
                  </div>
                )}

                {error && (
                  <div className="text-center py-8 text-red-500">
                    Failed to load version history
                  </div>
                )}

                {history?.map((version, index) => (
                  <div
                    key={version.id}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedVersion === version.versionNumber
                        ? 'border-blue-500 bg-blue-50'
                        : version.isActive
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => setSelectedVersion(version.versionNumber)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {getChangeIcon(version.changeSource)}
                        <div>
                          <span className="font-medium text-sm">
                            v{version.versionNumber}
                          </span>
                          {version.isActive && (
                            <Badge variant="secondary" className="ml-2 text-xs">
                              Current
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(version.createdAt), { addSuffix: true })}
                        </div>
                        {version.aiConfidence && (
                          <Badge variant="outline" className="text-xs mt-1">
                            {Math.round(version.aiConfidence * 100)}% AI
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="text-sm mb-2">
                      <span className="text-muted-foreground">
                        {getChangeLabel(version.changeSource)}:
                      </span>
                      <span className="ml-1">{version.changeDescription}</span>
                    </div>

                    <div className="text-xs text-muted-foreground bg-gray-50 p-2 rounded">
                      {truncateText(version.fieldValue)}
                    </div>

                    {version.aiSourceQuotes && version.aiSourceQuotes.length > 0 && (
                      <div className="mt-2 text-xs">
                        <div className="text-muted-foreground mb-1">AI Evidence:</div>
                        <div className="bg-blue-50 p-2 rounded text-blue-700 italic">
                          "{version.aiSourceQuotes[0].quote}"
                          {version.aiSourceQuotes.length > 1 && (
                            <span className="text-blue-500 ml-1">
                              +{version.aiSourceQuotes.length - 1} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {!version.isActive && (
                      <div className="mt-3 flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestore(version.versionNumber);
                          }}
                          disabled={rollbackMutation.isPending}
                        >
                          <RotateCcw className="h-3 w-3 mr-1" />
                          Restore
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Version Preview */}
          <div className="space-y-4">
            <h3 className="font-medium">Version Preview</h3>
            
            {selectedVersion ? (
              <div className="space-y-4">
                {(() => {
                  const version = history?.find(v => v.versionNumber === selectedVersion);
                  if (!version) return null;

                  return (
                    <>
                      <div className="border rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-3">
                          {getChangeIcon(version.changeSource)}
                          <span className="font-medium">Version {version.versionNumber}</span>
                          <Badge variant="outline" className="text-xs">
                            {getChangeLabel(version.changeSource)}
                          </Badge>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="text-sm font-medium text-muted-foreground">Content:</label>
                            <div className="mt-1 p-3 border rounded bg-gray-50">
                              {version.fieldValue}
                            </div>
                          </div>

                          {version.previousValue && (
                            <div>
                              <label className="text-sm font-medium text-muted-foreground">Previous Value:</label>
                              <div className="mt-1 p-3 border rounded bg-red-50 text-red-700">
                                {version.previousValue}
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="text-sm font-medium text-muted-foreground">Description:</label>
                            <p className="text-sm mt-1">{version.changeDescription}</p>
                          </div>

                          {version.aiConfidence && (
                            <div>
                              <label className="text-sm font-medium text-muted-foreground">AI Confidence:</label>
                              <div className="mt-1">
                                <Badge variant="secondary">
                                  {Math.round(version.aiConfidence * 100)}%
                                </Badge>
                              </div>
                            </div>
                          )}

                          {version.aiSourceQuotes && version.aiSourceQuotes.length > 0 && (
                            <div>
                              <label className="text-sm font-medium text-muted-foreground">Supporting Evidence:</label>
                              <div className="mt-1 space-y-2">
                                {version.aiSourceQuotes.map((quote, idx) => (
                                  <div key={idx} className="bg-blue-50 p-2 rounded text-sm">
                                    <div className="italic text-blue-700">"{quote.quote}"</div>
                                    <div className="text-xs text-blue-600 mt-1">
                                      — {quote.speaker} ({Math.round(quote.relevance * 100)}% relevance)
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {!version.isActive && (
                        <Button
                          onClick={() => handleRestore(version.versionNumber)}
                          disabled={rollbackMutation.isPending}
                          className="w-full"
                        >
                          <RotateCcw className="h-4 w-4 mr-2" />
                          {rollbackMutation.isPending ? 'Restoring...' : `Restore Version ${version.versionNumber}`}
                        </Button>
                      )}
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="border rounded-lg p-8 text-center text-muted-foreground">
                <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Select a version from the timeline to preview its content and details.</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}