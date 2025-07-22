import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ExternalLink, CheckCircle, AlertCircle, Settings, Unlink, RefreshCw } from "lucide-react";

interface ZoomCredentials {
  id: number;
  userId: number;
  authType: 'oauth' | 'server_to_server';
  zoomUserId?: string;
  zoomAccountId?: string;
  scope?: string;
  createdAt: string;
}

export default function ZoomOAuthConnect() {
  const [isConnecting, setIsConnecting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch current Zoom connection status
  const { data: credentials, isLoading } = useQuery<ZoomCredentials | null>({
    queryKey: ['/api/zoom/credentials'],
    queryFn: async () => {
      try {
        const response = await apiRequest('GET', '/api/zoom/credentials');
        if (response.ok) {
          return await response.json();
        }
        return null;
      } catch {
        return null;
      }
    },
  });

  // Connect to Zoom via OAuth
  const connectMutation = useMutation({
    mutationFn: async (isAccountLevel: boolean = false) => {
      setIsConnecting(true);
      const url = isAccountLevel ? '/api/auth/zoom/connect?account=true' : '/api/auth/zoom/connect';
      const response = await apiRequest('GET', url);
      const data = await response.json();
      
      // Redirect to Zoom OAuth
      window.location.href = data.authUrl;
      return data;
    },
    onError: (error: any) => {
      setIsConnecting(false);
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: error.message || "Failed to connect to Zoom",
      });
    },
  });

  // Disconnect from Zoom
  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/auth/zoom/disconnect');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Disconnected",
        description: "Zoom account disconnected successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/zoom/credentials'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Disconnection Error",
        description: error.message || "Failed to disconnect Zoom account",
      });
    },
  });

  const handleConnect = () => {
    const authType = document.querySelector('input[name="authType"]:checked') as HTMLInputElement;
    const isAccountLevel = authType?.value === 'account';
    connectMutation.mutate(isAccountLevel);
  };

  const handleDisconnect = () => {
    if (confirm("Are you sure you want to disconnect your Zoom account? This will remove access to your meetings.")) {
      disconnectMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="h-4 bg-gray-300 rounded w-3/4 mb-2"></div>
            <div className="h-4 bg-gray-300 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const isConnected = credentials && credentials.authType === 'oauth';

  const syncMeetingsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/meetings/sync');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Sync Complete",
        description: data.message || `${data.meetings?.length || 0} new meetings synced with attendee email data`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/meetings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Sync Error",
        description: error.message || "Failed to sync meetings",
      });
    },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ExternalLink className="h-5 w-5 text-primary" />
            <CardTitle>Zoom Account Integration</CardTitle>
          </div>
          {isConnected && (
            <Badge variant="secondary" className="bg-green-100 text-green-800">
              <CheckCircle className="h-3 w-3 mr-1" />
              Connected
            </Badge>
          )}
        </div>
        <CardDescription>
          {isConnected 
            ? "Your Zoom account is connected and ready to sync meetings" 
            : "Connect your Zoom account to access meeting recordings and analytics"
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isConnected ? (
          <div className="space-y-4">
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-start space-x-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-medium text-green-900">Account Connected</h4>
                  <p className="text-sm text-green-700 mt-1">
                    Zoom User ID: {credentials.zoomUserId}
                  </p>
                  {credentials.authType === 'account' && (
                    <p className="text-sm text-green-700">
                      <strong>Account Admin:</strong> Can access all users in organization
                    </p>
                  )}
                  {credentials.scope && (
                    <p className="text-sm text-green-700">
                      Permissions: {credentials.scope.replace(/:/g, ', ')}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex space-x-3">
              <Button
                onClick={() => syncMeetingsMutation.mutate()}
                disabled={syncMeetingsMutation.isPending}
                className="flex-1"
              >
                {syncMeetingsMutation.isPending ? "Syncing..." : "Sync Meetings"}
              </Button>
              <Button
                variant="outline"
                onClick={handleDisconnect}
                disabled={disconnectMutation.isPending}
              >
                <Unlink className="h-4 w-4 mr-2" />
                {disconnectMutation.isPending ? "Disconnecting..." : "Disconnect"}
              </Button>
            </div>
            
            <div className="text-xs text-gray-500 mt-2">
              <strong>Enhanced Features:</strong> Attendee emails, join/leave times, and detailed participation data will be automatically retrieved for synced meetings.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-start space-x-3">
                <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-medium text-blue-900">Authentication Options</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Connect your individual Zoom account or use account-level admin access to manage all users' recordings.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Connection Type:</p>
              <div className="flex space-x-2">
                <input
                  type="radio"
                  id="individual"
                  name="authType"
                  value="individual"
                  defaultChecked
                  className="mt-1"
                />
                <label htmlFor="individual" className="text-sm">
                  <strong>Individual User:</strong> Access your personal meetings and recordings
                </label>
              </div>
              <div className="flex space-x-2">
                <input
                  type="radio"
                  id="account"
                  name="authType" 
                  value="account"
                  className="mt-1"
                />
                <label htmlFor="account" className="text-sm">
                  <strong>Account Admin:</strong> Access recordings from all users in your organization (requires admin permissions)
                </label>
              </div>
            </div>

            <Button
              onClick={handleConnect}
              disabled={connectMutation.isPending || isConnecting}
              className="w-full"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              {isConnecting ? "Connecting..." : "Connect Zoom Account"}
            </Button>

            <div className="text-center">
              <p className="text-sm text-gray-500">
                Don't have the required Zoom app setup?{" "}
                <button 
                  type="button"
                  className="text-primary hover:underline"
                  onClick={() => {/* TODO: Show legacy setup */}}
                >
                  Use manual configuration
                </button>
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}