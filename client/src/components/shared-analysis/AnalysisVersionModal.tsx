import React from 'react';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Clock, GitBranch, Bot, User, TrendingUp, AlertCircle } from 'lucide-react';
import { AnalysisVersion } from '@shared/schema';

interface AnalysisVersionModalProps {
  isOpen: boolean;
  onClose: () => void;
  versions: AnalysisVersion[];
  currentVersion: AnalysisVersion | null;
  currentCompletion: number;
  onContinue: (versionId: number) => void;
  onStartFresh: () => void;
  onCompare?: (versionId1: number, versionId2: number) => void;
}

export const AnalysisVersionModal: React.FC<AnalysisVersionModalProps> = ({
  isOpen,
  onClose,
  versions,
  currentVersion,
  currentCompletion,
  onContinue,
  onStartFresh,
  onCompare,
}) => {
  const [selectedVersions, setSelectedVersions] = React.useState<number[]>([]);
  
  const getSourceIcon = (sourceType: string | null) => {
    if (sourceType === 'ai_analysis') return <Bot className="w-4 h-4" />;
    if (sourceType === 'manual' || sourceType === 'user_edit') return <User className="w-4 h-4" />;
    return <GitBranch className="w-4 h-4" />;
  };
  
  const getStatusBadge = (version: AnalysisVersion) => {
    if (version.isCurrent) return <Badge variant="default">Current</Badge>;
    if (version.completionPercentage && version.completionPercentage >= 100) {
      return <Badge variant="secondary">Complete</Badge>;
    }
    if (version.completionPercentage && version.completionPercentage > 0) {
      return <Badge variant="outline">{version.completionPercentage}%</Badge>;
    }
    return <Badge variant="secondary">Draft</Badge>;
  };
  
  const handleVersionSelect = (versionId: number) => {
    if (!onCompare) return;
    
    setSelectedVersions(prev => {
      if (prev.includes(versionId)) {
        return prev.filter(id => id !== versionId);
      }
      if (prev.length >= 2) {
        return [prev[1], versionId];
      }
      return [...prev, versionId];
    });
  };
  
  const daysSinceLastVersion = currentVersion?.createdAt
    ? Math.floor((Date.now() - new Date(currentVersion.createdAt).getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitBranch className="w-5 h-5" />
            Analysis Version History
          </DialogTitle>
          <DialogDescription>
            {versions.length > 0 
              ? `${versions.length} version${versions.length > 1 ? 's' : ''} found for this meeting`
              : 'No previous analysis found for this meeting'}
          </DialogDescription>
        </DialogHeader>
        
        {versions.length > 0 && (
          <>
            {daysSinceLastVersion > 30 && (
              <div className="flex items-center gap-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 rounded-md">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span className="text-sm">
                  The current version is {daysSinceLastVersion} days old. Consider starting fresh for up-to-date analysis.
                </span>
              </div>
            )}
            
            <ScrollArea className="max-h-[400px] pr-4">
              <div className="space-y-3">
                {versions.map((version) => (
                  <div 
                    key={version.id}
                    className={`p-4 border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer ${
                      selectedVersions.includes(version.id) ? 'ring-2 ring-primary' : ''
                    }`}
                    onClick={() => handleVersionSelect(version.id)}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          Version {version.versionNumber}
                        </span>
                        {version.versionLabel && (
                          <span className="text-sm text-muted-foreground">
                            - {version.versionLabel}
                          </span>
                        )}
                        {getStatusBadge(version)}
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        {getSourceIcon(version.sourceType)}
                      </div>
                    </div>
                    
                    {version.changeSummary && (
                      <p className="text-sm text-muted-foreground mb-2">
                        {version.changeSummary}
                      </p>
                    )}
                    
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      {version.createdAt && (
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {format(new Date(version.createdAt), 'MMM dd, yyyy h:mm a')}
                        </div>
                      )}
                      {version.confidenceScore && (
                        <div className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          {Math.round(version.confidenceScore * 100)}% confidence
                        </div>
                      )}
                      {version.aiModel && (
                        <Badge variant="outline" className="text-xs">
                          {version.aiModel}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </>
        )}
        
        <DialogFooter className="flex gap-2">
          {versions.length > 0 && currentVersion ? (
            <>
              <Button
                variant="default"
                onClick={() => onContinue(currentVersion.id)}
              >
                Continue with Version {currentVersion.versionNumber}
                {currentCompletion > 0 && ` (${currentCompletion}% complete)`}
              </Button>
              {onCompare && selectedVersions.length === 2 && (
                <Button
                  variant="outline"
                  onClick={() => onCompare(selectedVersions[0], selectedVersions[1])}
                >
                  Compare Selected
                </Button>
              )}
            </>
          ) : null}
          <Button
            variant={versions.length > 0 ? "outline" : "default"}
            onClick={onStartFresh}
          >
            Start Fresh Analysis
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};