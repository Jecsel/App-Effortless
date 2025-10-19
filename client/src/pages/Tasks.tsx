import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExternalLink, RefreshCw, Maximize2, Minimize2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';

const Tasks: React.FC = () => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [embedError, setEmbedError] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // TaskSync configuration
  const TASKSYNC_BASE_URL = import.meta.env.VITE_TASKSYNC_URL || 'https://task-flow-sync.replit.app';
  const TASKSYNC_URL = `${TASKSYNC_BASE_URL}?hideHeader=true`;
  
  // Get sync status
  const { data: syncStatus } = useQuery<{
    lastSync: string | null;
    nextScheduled: string;
    intervalMinutes: number;
  }>({
    queryKey: ['/api/task-sync/sync-status'],
    refetchInterval: 60000, // Refresh every minute
  });

  // Handle iframe load
  const handleIframeLoad = () => {
    setIsLoading(false);
    
    // Check if iframe loaded successfully
    try {
      const iframe = iframeRef.current;
      if (iframe && iframe.contentWindow) {
        // Try to access the iframe to detect if it loaded properly
        try {
          // This will throw if cross-origin blocks access
          const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
          
          // If we can access it, the iframe loaded successfully
          setEmbedError(false);
          
          // Send theme configuration to TaskSync
          iframe.contentWindow.postMessage({
            type: 'TASKSYNC_THEME',
            theme: {
              primaryColor: '#3b82f6',
              backgroundColor: '#ffffff',
              textColor: '#1f2937',
              borderRadius: '0.5rem',
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }
          }, TASKSYNC_BASE_URL);
        } catch (e) {
          // Cross-origin access blocked but iframe might still be working
          console.log('Cross-origin access restricted, attempting postMessage communication');
          
          // Still try to send theme via postMessage
          iframe.contentWindow.postMessage({
            type: 'TASKSYNC_THEME',
            theme: {
              primaryColor: '#3b82f6',
              backgroundColor: '#ffffff',
              textColor: '#1f2937',
              borderRadius: '0.5rem',
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }
          }, TASKSYNC_BASE_URL);
        }
      }
    } catch (error) {
      console.error('Error handling iframe load:', error);
    }
  };

  // Handle iframe error
  const handleIframeError = () => {
    setIsLoading(false);
    setEmbedError(true);
    console.error('Failed to load TaskSync in iframe');
  };

  // Handle manual sync
  const handleManualSync = async () => {
    if (isSyncing) return; // Prevent multiple simultaneous syncs
    
    setIsSyncing(true);
    try {
      const response = await fetch('/api/task-sync/manual-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include'
      });

      if (response.ok) {
        const result = await response.json();
        toast({
          title: 'Sync Successful',
          description: `Synced ${result.contactsSynced} contacts with ${result.tasksSynced} tasks`,
        });
        
        // Refresh iframe
        if (iframeRef.current) {
          iframeRef.current.src = iframeRef.current.src;
        }
      } else {
        throw new Error('Sync failed');
      }
    } catch (error) {
      toast({
        title: 'Sync Failed',
        description: 'Failed to sync tasks. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Toggle fullscreen mode
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  // Open in new tab
  const openInNewTab = () => {
    window.open(TASKSYNC_BASE_URL, '_blank');
  };

  // Refresh iframe
  const refreshIframe = () => {
    if (isRefreshing) return; // Prevent multiple simultaneous refreshes
    
    if (iframeRef.current) {
      setIsRefreshing(true);
      setIsLoading(true);
      iframeRef.current.src = iframeRef.current.src;
      
      // Clear refreshing state after a short delay
      setTimeout(() => {
        setIsRefreshing(false);
      }, 1000);
    }
  };

  // Format date helper
  const formatDate = (date: string | null) => {
    if (!date) return 'Never';
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className={`flex flex-col h-full ${isFullscreen ? 'fixed inset-0 z-50 bg-background' : ''}`}>
      <Card className="flex-1 flex flex-col">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Task Management</CardTitle>
              <CardDescription className="mt-1">
                Manage all your meeting tasks and assignments in one place
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {syncStatus && (
                <div className="text-sm text-muted-foreground mr-4">
                  Last sync: {formatDate(syncStatus.lastSync)}
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleManualSync}
                disabled={isSyncing}
                title={isSyncing ? "Syncing..." : "Sync Now"}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={refreshIframe}
                disabled={isRefreshing}
                title={isRefreshing ? "Refreshing..." : "Refresh"}
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleFullscreen}
                title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={openInNewTab}
                title="Open in New Tab"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-1 p-0 relative">
          {isLoading && !embedError && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
              <div className="flex flex-col items-center gap-3">
                <RefreshCw className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading TaskSync...</p>
              </div>
            </div>
          )}
          
          {embedError ? (
            <div className="flex flex-col items-center justify-center h-[600px] gap-4">
              <div className="text-center space-y-2">
                <h3 className="text-lg font-semibold">Unable to embed TaskSync</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  TaskSync needs to be configured to allow embedding from this domain.
                  You can still access it in a new tab.
                </p>
              </div>
              <div className="flex gap-2">
                <Button onClick={openInNewTab}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open TaskSync
                </Button>
                <Button variant="outline" onClick={() => {
                  setEmbedError(false);
                  setIsLoading(true);
                  refreshIframe();
                }}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
              </div>
              <div className="mt-4 p-4 bg-muted rounded-lg max-w-md">
                <p className="text-xs text-muted-foreground">
                  <strong>For TaskSync developers:</strong> Configure CORS headers and remove X-Frame-Options 
                  to allow embedding from app.effortlessva.ai
                </p>
              </div>
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              src={TASKSYNC_URL}
              className="w-full h-full border-0 rounded-b-lg"
              style={{ minHeight: isFullscreen ? 'calc(100vh - 120px)' : '600px' }}
              onLoad={handleIframeLoad}
              onError={handleIframeError}
              title="TaskSync - Task Management"
              allow="clipboard-write"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-modals"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Tasks;