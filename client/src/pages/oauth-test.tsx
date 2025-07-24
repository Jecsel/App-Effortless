import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, CheckCircle, AlertCircle } from 'lucide-react';

export default function OAuthTest() {
  const [authUrl, setAuthUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  const getAuthUrl = async () => {
    setLoading(true);
    setStatus('loading');
    try {
      const response = await fetch('/api/auth/crm/authorize');
      const data = await response.json();
      
      if (data.authUrl) {
        setAuthUrl(data.authUrl);
        setStatus('ready');
      } else {
        setStatus('error');
      }
    } catch (error) {
      console.error('Failed to get auth URL:', error);
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  const testCurrentToken = async () => {
    try {
      const response = await fetch('/api/auth/crm/test');
      const data = await response.json();

    } catch (error) {
      console.error('Token test failed:', error);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">GoHighLevel OAuth Test</h1>
        <p className="text-muted-foreground mt-2">
          Test the OAuth flow to retrieve opportunity data from GoHighLevel
        </p>
      </div>

      <div className="grid gap-6">
        {/* OAuth Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              OAuth Configuration
            </CardTitle>
            <CardDescription>
              OAuth credentials are configured and ready for testing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="font-medium">Redirect URI:</p>
                <code className="text-sm bg-muted p-2 rounded block">
                  {typeof window !== 'undefined' ? `${window.location.origin}/api/auth/crm/callback` : '/api/auth/crm/callback'}
                </code>
              </div>
              <div>
                <p className="font-medium">Required Scopes:</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  <Badge variant="outline">opportunities.readonly</Badge>
                  <Badge variant="outline">opportunities.write</Badge>
                  <Badge variant="outline">contacts.readonly</Badge>
                  <Badge variant="outline">locations.readonly</Badge>
                  <Badge variant="outline">users.readonly</Badge>
                  <Badge variant="outline">calendars.readonly</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* OAuth Flow */}
        <Card>
          <CardHeader>
            <CardTitle>OAuth Authorization Flow</CardTitle>
            <CardDescription>
              Step 1: Generate authorization URL and authorize the application
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              onClick={getAuthUrl} 
              disabled={loading}
              className="w-full"
            >
              {loading ? 'Generating...' : 'Generate Authorization URL'}
            </Button>

            {status === 'ready' && authUrl && (
              <div className="space-y-3">
                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                  <p className="font-medium text-green-800 dark:text-green-200 mb-2">
                    Authorization URL Generated Successfully!
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-300 mb-3">
                    Click the button below to authorize the application in GoHighLevel:
                  </p>
                  <Button asChild className="w-full">
                    <a href={authUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Authorize in GoHighLevel
                    </a>
                  </Button>
                </div>
                
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium mb-2">Show Authorization URL</summary>
                  <code className="text-xs bg-muted p-2 rounded block break-all">
                    {authUrl}
                  </code>
                </details>
              </div>
            )}

            {status === 'error' && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <div className="flex items-center gap-2 text-red-800 dark:text-red-200">
                  <AlertCircle className="h-4 w-4" />
                  <p className="font-medium">Failed to generate authorization URL</p>
                </div>
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                  Check that all OAuth environment variables are properly configured.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Token Test */}
        <Card>
          <CardHeader>
            <CardTitle>Token Testing</CardTitle>
            <CardDescription>
              Test the current token (if any) against GHL API
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={testCurrentToken}
              variant="outline" 
              className="w-full"
            >
              Test Current Token
            </Button>
            <p className="text-sm text-muted-foreground mt-2">
              Check browser console for test results
            </p>
          </CardContent>
        </Card>

        {/* Instructions */}
        <Card>
          <CardHeader>
            <CardTitle>Next Steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <p className="font-medium">After authorization:</p>
              <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                <li>You'll be redirected back to the callback URL</li>
                <li>The system will exchange the authorization code for access tokens</li>
                <li>You'll see a success message with token information</li>
                <li>The fresh token can be used to retrieve opportunity data</li>
              </ol>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}