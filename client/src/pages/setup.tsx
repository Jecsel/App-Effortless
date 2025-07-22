import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, RefreshCw, Settings, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import LoadingOverlay from "@/components/loading-overlay";
import ErrorToast from "@/components/error-toast";

export default function Setup() {
  const [credentials, setCredentials] = useState({
    accountId: "",
    clientId: "",
    clientSecret: "",
  });
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: existingCredentials, isLoading } = useQuery({
    queryKey: ['/api/zoom/credentials/1'], // Using hardcoded user ID for demo
    retry: false,
  });

  const saveCredentialsMutation = useMutation({
    mutationFn: async (data: typeof credentials) => {
      const response = await apiRequest('POST', '/api/zoom/credentials', {
        ...data,
        userId: 1, // Using hardcoded user ID for demo
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Zoom credentials saved and verified successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/zoom/credentials/1'] });
    },
    onError: (error: any) => {
      setError(error.message || "Failed to save credentials");
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/zoom/test/1');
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
      const response = await apiRequest('POST', '/api/meetings/sync/1');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Sync Complete",
        description: `${data.meetings?.length || 0} new meetings synced successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/meetings/1'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/1'] });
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

      {/* Zoom Integration Setup */}
      <Card>
        <CardHeader>
          <div className="flex items-center space-x-2">
            <Settings className="h-5 w-5 text-primary" />
            <CardTitle>Zoom API Configuration</CardTitle>
          </div>
          <CardDescription>
            Connect your Zoom account to retrieve meeting transcripts and analytics
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {existingCredentials ? (
            <div className="space-y-4">
              <div className="flex items-center space-x-2 p-4 bg-success/10 rounded-lg">
                <CheckCircle className="h-5 w-5 text-success" />
                <span className="text-success font-medium">Zoom account connected successfully</span>
                <Badge variant="secondary">Active</Badge>
              </div>
              
              <div className="flex space-x-3">
                <Button 
                  onClick={handleTestConnection}
                  disabled={testConnectionMutation.isPending}
                  variant="outline"
                  className="flex-1"
                >
                  {testConnectionMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    "Test Connection & Scopes"
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-medium text-blue-900 mb-2">Quick Setup Guide</h4>
                <ol className="text-sm text-blue-800 space-y-2">
                  <li className="flex items-start">
                    <span className="font-medium mr-2">1.</span>
                    <div>
                      Visit the <a href="https://marketplace.zoom.us/develop/create" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline inline-flex items-center">
                        Zoom Marketplace <ExternalLink className="h-3 w-3 ml-1" />
                      </a> and create a Server-to-Server OAuth app
                    </div>
                  </li>
                  <li className="flex items-start">
                    <span className="font-medium mr-2">2.</span>
                    <div>
                      <span>Add these required scopes to your app:</span>
                      <div className="mt-1 space-x-1">
                        <code className="bg-blue-100 px-1 rounded text-xs">user:read:user:admin</code>
                        <code className="bg-blue-100 px-1 rounded text-xs">user:read:user</code>
                        <code className="bg-blue-100 px-1 rounded text-xs">meeting:read:list_meetings</code>
                        <code className="bg-blue-100 px-1 rounded text-xs">meeting:read:list_meetings:admin</code>
                        <code className="bg-blue-100 px-1 rounded text-xs">recording:read:admin</code>
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <span className="font-medium mr-2">3.</span>
                    <span>Activate your app and copy your credentials below</span>
                  </li>
                  <li className="flex items-start">
                    <span className="font-medium mr-2">4.</span>
                    <span className="text-orange-700">⚠️ Important: After adding scopes, you must <strong>reactivate</strong> your app for changes to take effect</span>
                  </li>
                </ol>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <Label htmlFor="accountId">Account ID</Label>
                    <Input
                      id="accountId"
                      type="password"
                      placeholder="Enter your Zoom Account ID"
                      value={credentials.accountId}
                      onChange={(e) => setCredentials(prev => ({ ...prev, accountId: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="clientId">Client ID</Label>
                    <Input
                      id="clientId"
                      type="password"
                      placeholder="Enter your Zoom Client ID"
                      value={credentials.clientId}
                      onChange={(e) => setCredentials(prev => ({ ...prev, clientId: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="clientSecret">Client Secret</Label>
                    <Input
                      id="clientSecret"
                      type="password"
                      placeholder="Enter your Zoom Client Secret"
                      value={credentials.clientSecret}
                      onChange={(e) => setCredentials(prev => ({ ...prev, clientSecret: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={saveCredentialsMutation.isPending}
                >
                  {saveCredentialsMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Testing Connection...
                    </>
                  ) : (
                    "Save & Test Connection"
                  )}
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {existingCredentials && (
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
