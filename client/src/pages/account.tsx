import { useAuth } from "@/hooks/use-auth";
import { AlertCircle } from "lucide-react";
import { AccountAdmin } from "@/components/account-admin";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AccountPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.username === 'effortless@processperfect.com.au';

  return (
    <div className="space-y-8 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Account Management</h1>
        <p className="text-gray-600">Manage all users and recordings across your entire Zoom account</p>
      </div>

      {!isSuperAdmin && (
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-5 w-5" />
              Restricted Access
            </CardTitle>
            <CardDescription>
              Account management is restricted to authorized administrators
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-800">
                <strong>Access Denied:</strong> This page provides account-level management capabilities for all users and recordings in your Zoom organization. Only the authorized super administrator can access this functionality.
              </p>
              <p className="text-sm text-amber-700 mt-2">
                If you need access to this system, please contact your administrator.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {isSuperAdmin && <AccountAdmin />}
    </div>
  );
}