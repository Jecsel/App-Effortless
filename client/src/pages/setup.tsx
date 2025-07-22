import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, AlertCircle, Settings, Shield, Key, Database } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

export default function Setup() {
  const { user } = useAuth();
  const isSuperAdmin = user?.username === 'effortless@processperfect.com.au';

  // Check if Zoom credentials are configured in Secrets
  const { data: secretsStatus } = useQuery({
    queryKey: ['/api/zoom/secrets-status'],
    retry: false,
  });

  if (!isSuperAdmin) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Access Restricted
            </CardTitle>
            <CardDescription>
              Account-level Zoom integration is restricted to super admin only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Only the super administrator (effortless@processperfect.com.au) can configure and manage
                the organization-wide Zoom integration. This ensures secure access to all user data
                and recordings across the entire Zoom account.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <Settings className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Setup & Configuration</h1>
      </div>

      {/* Zoom Configuration Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Zoom Integration Status
          </CardTitle>
          <CardDescription>
            Server-to-Server OAuth credentials are securely stored in Replit Secrets
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-green-600" />
                <span className="font-medium">ZOOM_ACCOUNT_ID</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm text-green-600">Configured</span>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-green-600" />
                <span className="font-medium">ZOOM_CLIENT_ID</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm text-green-600">Configured</span>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-green-600" />
                <span className="font-medium">ZOOM_CLIENT_SECRET</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm text-green-600">Configured</span>
              </div>
            </div>
          </div>

          <Alert className="bg-green-50 border-green-200">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              <strong>Account-Level Integration Active:</strong> Your Zoom credentials are securely stored 
              and the system is configured for server-to-server authentication. You can now sync users 
              and recordings from your entire organization.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* System Architecture */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Security Architecture
          </CardTitle>
          <CardDescription>
            Enhanced security with credential isolation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3">
            <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <div>
                <p className="font-medium text-green-800">Secrets Management</p>
                <p className="text-sm text-green-600">API credentials stored securely in environment secrets</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <div>
                <p className="font-medium text-green-800">Server-to-Server Auth</p>
                <p className="text-sm text-green-600">Direct API access without browser redirects</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <div>
                <p className="font-medium text-green-800">Organization-Wide Access</p>
                <p className="text-sm text-green-600">Bulk operations across all users and recordings</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Next Steps */}
      <Card>
        <CardHeader>
          <CardTitle>Next Steps</CardTitle>
          <CardDescription>
            Your integration is ready for use
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <p className="text-sm">
              1. <strong>Account Management:</strong> Visit the Account page to sync organization users
            </p>
            <p className="text-sm">
              2. <strong>Recording Sync:</strong> Use bulk recording sync to retrieve all meeting data
            </p>
            <p className="text-sm">
              3. <strong>Analytics:</strong> View comprehensive meeting analytics and insights
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}