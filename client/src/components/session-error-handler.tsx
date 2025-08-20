import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function SessionErrorHandler() {
  const { toast } = useToast();

  const handleForceLogout = async () => {
    try {
      // Call force logout endpoint
      await fetch('/api/auth/force-logout', {
        method: 'POST',
        credentials: 'include'
      });

      // Clear local storage (except the hadSession flag during the reload)
      const keysToKeep = ['hadSession'];
      const itemsToKeep: Record<string, string> = {};
      keysToKeep.forEach(key => {
        const value = localStorage.getItem(key);
        if (value !== null) itemsToKeep[key] = value;
      });
      localStorage.clear();
      // Remove the hadSession flag after clearing
      localStorage.removeItem('hadSession');
      
      // Clear session storage
      sessionStorage.clear();

      toast({
        title: "Session cleared",
        description: "Please refresh the page to log in again",
      });

      // Reload after a short delay
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      console.error('Force logout error:', error);
      toast({
        title: "Error",
        description: "Failed to clear session. Please try clearing your browser cache manually.",
        variant: "destructive",
      });
    }
  };

  // Check for 401 errors - but only if user was previously authenticated
  useEffect(() => {
    const handleUnauthorized = (event: any) => {
      if (event.detail?.status === 401) {
        // Only show error if there's evidence of a previous session
        // Check for session-related data in localStorage or if there's a session cookie
        const hasSessionHistory = 
          localStorage.getItem('hadSession') === 'true' ||
          document.cookie.includes('zoom-analytics-prod') ||
          document.cookie.includes('zoom-analytics-dev');
        
        if (hasSessionHistory) {
          // Show clear cache button only for expired sessions, not initial loads
          const button = document.getElementById('session-error-button');
          if (button) {
            button.style.display = 'block';
          }
        }
      }
    };

    window.addEventListener('unauthorized', handleUnauthorized);
    return () => window.removeEventListener('unauthorized', handleUnauthorized);
  }, []);

  return (
    <div
      id="session-error-button"
      className="fixed bottom-4 right-4 p-4 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-red-200 dark:border-red-800"
      style={{ display: 'none' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <AlertCircle className="h-5 w-5 text-red-500" />
        <p className="text-sm font-semibold">Session Error Detected</p>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
        Your session may be outdated. Clear your browser cache to fix this issue.
      </p>
      <Button
        onClick={handleForceLogout}
        variant="destructive"
        size="sm"
        className="w-full"
      >
        Clear Session & Reload
      </Button>
    </div>
  );
}