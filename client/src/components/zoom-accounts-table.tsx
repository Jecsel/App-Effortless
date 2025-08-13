import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

interface ZoomAccount {
  zoom_user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  display_name: string;
  displayName: string;
  total_meetings: number;
  latest_meeting: string;
  meetings_last_30_days: number;
  recently_synced: number;
  last_sync_time: string;
  status: 'active' | 'warning' | 'inactive';
}

interface ZoomAccountsData {
  accounts: ZoomAccount[];
  totalAccounts: number;
  activeAccounts: number;
  lastUpdated: string;
}

export default function ZoomAccountsTable() {
  const { data: accountsData, isLoading, error } = useQuery<ZoomAccountsData>({
    queryKey: ['/api/zoom/accounts-status'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 30000
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Zoom Account Sync Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading Zoom accounts...</div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Zoom Account Sync Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-red-500">
            Failed to load Zoom accounts data
          </div>
        </CardContent>
      </Card>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-100 text-green-800">Active</Badge>;
      case 'warning':
        return <Badge className="bg-yellow-100 text-yellow-800">Warning</Badge>;
      case 'inactive':
        return <Badge className="bg-red-100 text-red-800">Inactive</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800">Unknown</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Never';
    try {
      const date = new Date(dateString);
      return formatDistanceToNow(date, { addSuffix: true });
    } catch {
      return 'Invalid date';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Zoom Account Sync Status</span>
          <div className="text-sm text-gray-500">
            {accountsData?.activeAccounts}/{accountsData?.totalAccounts} Active
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left p-2 font-medium">User</th>
                <th className="text-left p-2 font-medium">Email</th>
                <th className="text-center p-2 font-medium">Status</th>
                <th className="text-center p-2 font-medium">Total Meetings</th>
                <th className="text-center p-2 font-medium">Recent (30d)</th>
                <th className="text-left p-2 font-medium">Latest Meeting</th>
                <th className="text-left p-2 font-medium">Last Synced</th>
              </tr>
            </thead>
            <tbody>
              {accountsData?.accounts.map((account) => (
                <tr key={account.zoom_user_id} className="border-b hover:bg-gray-50">
                  <td className="p-2">
                    <div className="font-medium">
                      {account.displayName || `${account.first_name || ''} ${account.last_name || ''}`.trim() || 'Unknown User'}
                    </div>
                  </td>
                  <td className="p-2">
                    <div className="text-sm text-gray-600">
                      {account.email || 'No email'}
                    </div>
                  </td>
                  <td className="p-2 text-center">
                    {getStatusBadge(account.status)}
                  </td>
                  <td className="p-2 text-center">
                    <div className="font-medium">{account.total_meetings}</div>
                  </td>
                  <td className="p-2 text-center">
                    <div className="font-medium">{account.meetings_last_30_days}</div>
                  </td>
                  <td className="p-2">
                    <div className="text-sm">
                      {formatDate(account.latest_meeting)}
                    </div>
                  </td>
                  <td className="p-2">
                    <div className="text-sm">
                      {formatDate(account.last_sync_time)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {accountsData?.accounts.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No Zoom accounts found
            </div>
          )}
        </div>
        
        <div className="mt-4 text-xs text-gray-400 text-center">
          Last updated: {accountsData?.lastUpdated && formatDate(accountsData.lastUpdated)}
        </div>
      </CardContent>
    </Card>
  );
}