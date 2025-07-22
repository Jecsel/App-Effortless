import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, RefreshCw, Settings, ExternalLink, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import LoadingOverlay from "@/components/loading-overlay";
import ErrorToast from "@/components/error-toast";
import ZoomOAuthConnect from "@/components/zoom-oauth-connect";
import { useAuth } from "@/hooks/use-auth";

export default function Setup() {
  const [credentials, setCredentials] = useState({
    accountId: "",
    clientId: "",
    clientSecret: "",
  });
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  const isSuperAdmin = user?.username === 'effortless@processperfect.com.au';

  // Handle OAuth callback messages
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success');
    const error = urlParams.get('error');
    const message = urlParams.get('message');

    if (success === 'zoom_connected') {
      toast({
        title: "Success",
        description: decodeURIComponent(message || 'Zoom account connected successfully'),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/zoom/credentials'] });
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (error) {
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: decodeURIComponent(message || 'Failed to connect Zoom account'),
      });
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [toast, queryClient]);

  const { data: existingCredentials, isLoading } = useQuery({
    queryKey: ['/api/zoom/credentials'],
    retry: false,
  });

  const saveCredentialsMutation = useMutation({
    mutationFn: async (data: typeof credentials) => {
      const response = await apiRequest('POST', '/api/zoom/credentials', data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Zoom credentials saved and verified successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/zoom/credentials'] });
    },
    onError: (error: any) => {
      setError(error.message || "Failed to save credentials");
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/zoom/test');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Connection Test Successful",
        description: data.message,
      });
    },
    onError: (error: any) => {
      setError(error.message || error.troubleshooting || "Failed to test connection");
    },
  });

  const syncMeetingsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/meetings/sync');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Sync Complete",
        description: `${data.meetings?.length || 0} new meetings synced successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/meetings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard'] });
    },
    onError: (error: any) => {
      setError(error.message || "Failed to sync meetings");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
      setError("Please fill in all credential fields");
      return;
    }
    saveCredentialsMutation.mutate(credentials);
  };

  const handleTestConnection = () => {
    if (!existingCredentials) {
      setError("Please configure Zoom credentials first");
      return;
    }
    testConnectionMutation.mutate();
  };

  const handleSyncMeetings = () => {
    if (!existingCredentials) {
      setError("Please configure Zoom credentials first");
      return;
    }
    syncMeetingsMutation.mutate();
  };

  if (isLoading) {
    return <LoadingOverlay message="Loading setup..." />;
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Setup</h1>
        <p className="text-gray-600">Configure your Zoom integration to start analyzing meetings</p>
      </div>

      {/* Access Control Notice */}
      {!isSuperAdmin && (
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-5 w-5" />
              Restricted Access
            </CardTitle>
            <CardDescription>
              Account-level Zoom integration is restricted to authorized administrators
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-800">
                <strong>Access Denied:</strong> This system provides account-level access to retrieve recordings from all users in your Zoom organization. Only the authorized super administrator (effortless@processperfect.com.au) can configure and use this integration.
              </p>
              <p className="text-sm text-amber-700 mt-2">
                If you need access to this system, please contact your administrator.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* OAuth Zoom Integration - Super Admin Only */}
      {isSuperAdmin && <ZoomOAuthConnect />}



      {isSuperAdmin && existingCredentials && (
        <>
          <Separator />

          {/* Meeting Sync */}
          <Card>
            <CardHeader>
              <CardTitle>Meeting Synchronization</CardTitle>
              <CardDescription>
                Sync your recent meetings and start analyzing transcripts
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="bg-gray-50 border rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 mb-2">What happens during sync?</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• Retrieves meetings from the last 30 days</li>
                    <li>• Downloads available transcripts</li>
                    <li>• Analyzes talk time, sentiment, and key phrases</li>
                    <li>• Generates actionable insights</li>
                  </ul>
                </div>
                
                <Button 
                  onClick={handleSyncMeetings}
                  disabled={syncMeetingsMutation.isPending}
                  className="w-full"
                >
                  {syncMeetingsMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Syncing Meetings...
                    </>
                  ) : (
                    "Sync Recent Meetings"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {error && (
        <ErrorToast
          message={error}
          onDismiss={() => setError(null)}
        />
      )}
    </div>
  );
}
