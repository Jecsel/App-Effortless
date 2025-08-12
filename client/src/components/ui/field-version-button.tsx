import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { History, Clock } from 'lucide-react';
import { FieldVersionModal } from './field-version-modal';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface FieldVersionButtonProps {
  shareToken: string;
  fieldPath: string;
  fieldName: string;
  currentValue: string;
  onVersionRestored?: () => void;
  size?: 'sm' | 'default';
  showVersionNumber?: boolean;
}

export function FieldVersionButton({
  shareToken,
  fieldPath,
  fieldName,
  currentValue,
  onVersionRestored,
  size = 'sm',
  showVersionNumber = true
}: FieldVersionButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Fetch current version info
  const { data: versionInfo } = useQuery({
    queryKey: ['/api/simple-field-version', shareToken, fieldPath, 'current'],
    queryFn: async () => {
      try {
        const response = await apiRequest(`/api/simple-field-version/${shareToken}/${encodeURIComponent(fieldPath)}/history`);
        const history = response.history;
        if (history && history.length > 0) {
          const currentVersion = history.find((v: any) => v.isActive) || history[0];
          return {
            versionNumber: currentVersion.versionNumber,
            totalVersions: history.length,
            hasVersions: true
          };
        }
        return { hasVersions: false };
      } catch (error) {
        console.log('No version history found for field:', fieldPath);
        return { hasVersions: false };
      }
    },
    enabled: !!shareToken && !!fieldPath,
    refetchInterval: false,
    staleTime: 30000 // Cache for 30 seconds
  });

  const handleOpenModal = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleVersionRestored = () => {
    onVersionRestored?.();
    // Refetch version info after restoration
    // queryClient.invalidateQueries is handled in the modal
  };

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size={size}
            onClick={handleOpenModal}
            className="relative"
            disabled={!versionInfo?.hasVersions}
          >
            <History className="h-3 w-3" />
            {showVersionNumber && versionInfo?.hasVersions && (
              <>
                <span className="ml-1 text-xs">v{versionInfo.versionNumber}</span>
                {versionInfo.totalVersions > 1 && (
                  <Badge 
                    variant="secondary" 
                    className="ml-1 h-4 px-1 text-xs"
                  >
                    {versionInfo.totalVersions}
                  </Badge>
                )}
              </>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {versionInfo?.hasVersions ? (
            <div className="text-center">
              <div>View field version history</div>
              <div className="text-xs text-muted-foreground mt-1">
                {versionInfo.totalVersions} version{versionInfo.totalVersions !== 1 ? 's' : ''} available
              </div>
            </div>
          ) : (
            'No version history available'
          )}
        </TooltipContent>
      </Tooltip>

      <FieldVersionModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        shareToken={shareToken}
        fieldPath={fieldPath}
        fieldName={fieldName}
        currentValue={currentValue}
        onVersionRestored={handleVersionRestored}
      />
    </>
  );
}