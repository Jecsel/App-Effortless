import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Loader2, CheckCircle, AlertCircle, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';

export default function ApiTest() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [apiKey, setApiKey] = useState('');
  const [meetingId, setMeetingId] = useState('3314'); // Rob Rule meeting with key tasks
  const [zoomMeetingId, setZoomMeetingId] = useState('');
  const [ghlContactId, setGhlContactId] = useState('');
  const [testResult, setTestResult] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Check if user is admin
  const isAdmin = user?.role === 'admin';

  if (!isAdmin) {
    return (
      <div className="container mx-auto p-6">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access this page. Admin access required.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const testEndpoint = async (endpoint: string) => {
    if (!apiKey) {
      toast({
        title: "API Key Required",
        description: "Please enter your API key to test the endpoints",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    setTestResult(null);

    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();
      
      setTestResult({
        endpoint,
        status: response.status,
        statusText: response.statusText,
        success: response.ok,
        data
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: `API call successful (${response.status})`,
        });
      } else {
        toast({
          title: "API Error",
          description: data.error || `Request failed (${response.status})`,
          variant: "destructive"
        });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setTestResult({
        endpoint,
        success: false,
        error: errorMessage
      });
      
      toast({
        title: "Request Failed",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Content copied to clipboard",
    });
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">External API Test Console</h1>
        <p className="text-muted-foreground mt-2">
          Test the external API endpoints for retrieving key tasks and GHL contact information
        </p>
      </div>

      {/* API Key Input */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>API Configuration</CardTitle>
          <CardDescription>
            Enter your API key to authenticate requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="api-key">API Key</Label>
            <div className="flex gap-2">
              <Input
                id="api-key"
                type="password"
                placeholder="eva_live_..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="font-mono"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setApiKey('')}
              >
                Clear
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Generate an API key from the API Keys page with appropriate permissions
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Test Endpoints */}
      <Tabs defaultValue="meeting-id" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="meeting-id">By Meeting ID</TabsTrigger>
          <TabsTrigger value="zoom-id">By Zoom ID</TabsTrigger>
          <TabsTrigger value="contact">By Contact</TabsTrigger>
        </TabsList>

        {/* Test by Meeting ID */}
        <TabsContent value="meeting-id">
          <Card>
            <CardHeader>
              <CardTitle>Get Tasks by Meeting ID</CardTitle>
              <CardDescription>
                Fetch key tasks and GHL contacts for a specific meeting
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="meeting-id">Meeting ID</Label>
                <Input
                  id="meeting-id"
                  type="text"
                  placeholder="e.g., 3314"
                  value={meetingId}
                  onChange={(e) => setMeetingId(e.target.value)}
                />
              </div>
              
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm font-mono">
                  GET /api/external/meetings/{meetingId}/tasks-and-contacts
                </p>
              </div>

              <Button
                onClick={() => testEndpoint(`/api/external/meetings/${meetingId}/tasks-and-contacts`)}
                disabled={isLoading || !meetingId}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  'Test Endpoint'
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Test by Zoom Meeting ID */}
        <TabsContent value="zoom-id">
          <Card>
            <CardHeader>
              <CardTitle>Get Tasks by Zoom Meeting ID</CardTitle>
              <CardDescription>
                Fetch key tasks and GHL contacts using Zoom Meeting ID
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="zoom-meeting-id">Zoom Meeting ID</Label>
                <Input
                  id="zoom-meeting-id"
                  type="text"
                  placeholder="e.g., 84952486890"
                  value={zoomMeetingId}
                  onChange={(e) => setZoomMeetingId(e.target.value)}
                />
              </div>
              
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm font-mono">
                  GET /api/external/meetings/by-zoom-id/{zoomMeetingId}/tasks-and-contacts
                </p>
              </div>

              <Button
                onClick={() => testEndpoint(`/api/external/meetings/by-zoom-id/${zoomMeetingId}/tasks-and-contacts`)}
                disabled={isLoading || !zoomMeetingId}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  'Test Endpoint'
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Test by GHL Contact */}
        <TabsContent value="contact">
          <Card>
            <CardHeader>
              <CardTitle>Get All Tasks for Contact</CardTitle>
              <CardDescription>
                Fetch all key tasks from all meetings for a GHL contact
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ghl-contact-id">GHL Contact ID</Label>
                <Input
                  id="ghl-contact-id"
                  type="text"
                  placeholder="e.g., contact_12345"
                  value={ghlContactId}
                  onChange={(e) => setGhlContactId(e.target.value)}
                />
              </div>
              
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm font-mono">
                  GET /api/external/contacts/{ghlContactId}/all-tasks
                </p>
              </div>

              <Button
                onClick={() => testEndpoint(`/api/external/contacts/${ghlContactId}/all-tasks`)}
                disabled={isLoading || !ghlContactId}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  'Test Endpoint'
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Test Results */}
      {testResult && (
        <Card className="mt-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>API Response</CardTitle>
              <div className="flex items-center gap-2">
                {testResult.success ? (
                  <Badge variant="default" className="bg-green-500">
                    <CheckCircle className="mr-1 h-3 w-3" />
                    Success
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <AlertCircle className="mr-1 h-3 w-3" />
                    Error
                  </Badge>
                )}
                {testResult.status && (
                  <Badge variant="outline">
                    {testResult.status} {testResult.statusText}
                  </Badge>
                )}
              </div>
            </div>
            <CardDescription>
              {testResult.endpoint}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <Button
                size="sm"
                variant="outline"
                className="absolute top-2 right-2"
                onClick={() => copyToClipboard(JSON.stringify(testResult.data || testResult.error, null, 2))}
              >
                <Copy className="h-4 w-4" />
              </Button>
              <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-xs">
                {JSON.stringify(testResult.data || testResult.error, null, 2)}
              </pre>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}