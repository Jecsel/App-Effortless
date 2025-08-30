import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Key, 
  Plus, 
  Copy, 
  Trash2, 
  Edit, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  CheckCircle, 
  BarChart3,
  Shield,
  Calendar,
  Activity,
  Clock
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreVertical, RefreshCw } from 'lucide-react';

// Types
interface ApiKey {
  id: string;
  name: string;
  description: string | null;
  keyHash: string;
  permissions: string[];
  isActive: boolean;
  expiresAt: string | null;
  lastUsedAt: string | null;
  totalRequests: number;
  createdAt: string;
  updatedAt: string;
  createdByUserId: number;
}

interface ApiKeyUsage {
  id: string;
  apiKeyId: string;
  endpoint: string;
  method: string;
  statusCode: number;
  responseTime: number;
  ipAddress: string | null;
  userAgent: string | null;
  timestamp: string;
}

interface CreateApiKeyRequest {
  name: string;
  description?: string;
  permissions: string[];
  expiresAt?: string;
}

interface ApiKeyWithValue extends ApiKey {
  keyValue?: string;
}

// Available permissions grouped by category
const PERMISSION_CATEGORIES = {
  'Meeting Analysis': [
    'meetings:analysis:read',
    'meetings:links:read',
  ],
  'Contact Management': [
    'contacts:read',
    'contacts:search',
    'contacts:analyses:read',
  ],
  'CRM & Opportunities': [
    'opportunities:read',
  ],
  'System & Analytics': [
    'stats:system:read',
  ],
  'Administrative': [
    'admin:users:read',
    'admin:settings:read',
    'admin:*',
  ],
  'Full Access': [
    '*',
  ]
};

const ALL_PERMISSIONS = Object.values(PERMISSION_CATEGORIES).flat();

// Safe date formatting helpers
const formatSafeDate = (dateValue: string | null, formatString: string): string => {
  if (!dateValue) return 'Never';
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return 'Invalid Date';
  return format(date, formatString);
};

const formatSafeDistanceToNow = (dateValue: string | null): string => {
  if (!dateValue) return 'Never';
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return 'Invalid Date';
  return formatDistanceToNow(date, { addSuffix: true });
};

export default function ApiKeys() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showUsageDialog, setShowUsageDialog] = useState(false);
  const [selectedApiKeyForUsage, setSelectedApiKeyForUsage] = useState<string | null>(null);
  const [showKeyValue, setShowKeyValue] = useState<string | null>(null);
  const [confirmRegenerateId, setConfirmRegenerateId] = useState<string | null>(null);
  const [newApiKey, setNewApiKey] = useState<CreateApiKeyRequest>({
    name: '',
    description: '',
    permissions: [],
    expiresAt: ''
  });

  // Check if user is admin
  const isAdmin = user?.role === 'admin';

  if (!isAdmin) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">API Keys</h1>
          <p className="text-gray-600">Manage API keys for system integration</p>
        </div>
        
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-800">
              <Shield className="h-5 w-5" />
              Access Restricted
            </CardTitle>
            <CardDescription>
              API key management is restricted to administrators only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Only administrators can create and manage API keys for system integrations.
                Contact your administrator if you need API access.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Fetch API keys
  const { data: apiKeysData, isLoading: keysLoading } = useQuery<{ success: boolean; data: ApiKey[] }>({
    queryKey: ['/api/admin/api-keys'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch usage data for selected API key
  const { data: usageData } = useQuery<{ usage: ApiKeyUsage[] }>({
    queryKey: ['/api/admin/api-keys/usage', selectedApiKeyForUsage],
    enabled: !!selectedApiKeyForUsage,
  });

  // Create API key mutation
  const createMutation = useMutation({
    mutationFn: async (data: CreateApiKeyRequest) => {
      const response = await fetch('/api/admin/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create API key');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/api-keys'] });
      setShowCreateDialog(false);
      setNewApiKey({ name: '', description: '', permissions: [], expiresAt: '' });
      setShowKeyValue(data.data.apiKey);
      toast({
        title: "API Key Created",
        description: "Your new API key has been generated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete API key mutation
  const deleteMutation = useMutation({
    mutationFn: async (keyId: string) => {
      const response = await fetch(`/api/admin/api-keys/${keyId}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete API key');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/api-keys'] });
      toast({
        title: "API Key Deleted",
        description: "The API key has been permanently deleted.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Toggle API key status mutation
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ keyId, isActive }: { keyId: string; isActive: boolean }) => {
      const response = await fetch(`/api/admin/api-keys/${keyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update API key');
      }
      
      return response.json();
    },
    onSuccess: () => {
      // Force invalidate and refetch the API keys data
      queryClient.invalidateQueries({ queryKey: ['/api/admin/api-keys'] });
      queryClient.refetchQueries({ queryKey: ['/api/admin/api-keys'] });
      toast({
        title: "API Key Updated",
        description: "The API key status has been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Regenerate API key mutation
  const regenerateMutation = useMutation({
    mutationFn: async (keyId: string) => {
      const response = await fetch(`/api/admin/api-keys/${keyId}/regenerate`, {
        method: 'POST',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to regenerate API key');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/api-keys'] });
      setShowKeyValue(data.data.apiKey);
      toast({
        title: "API Key Regenerated",
        description: "Your API key has been regenerated. Save it securely - it will not be shown again.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const apiKeys = apiKeysData?.data || [];

  const handleCreateApiKey = () => {
    if (!newApiKey.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Please provide a name for the API key.",
        variant: "destructive",
      });
      return;
    }

    if (newApiKey.permissions.length === 0) {
      toast({
        title: "Validation Error", 
        description: "Please select at least one permission.",
        variant: "destructive",
      });
      return;
    }

    createMutation.mutate(newApiKey);
  };

  const handlePermissionToggle = (permission: string, checked: boolean) => {
    setNewApiKey(prev => ({
      ...prev,
      permissions: checked 
        ? [...prev.permissions, permission]
        : prev.permissions.filter(p => p !== permission)
    }));
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: `${label} copied to clipboard.`,
    });
  };

  const getStatusBadge = (apiKey: ApiKey) => {
    if (!apiKey.isActive) {
      return <Badge variant="destructive">Inactive</Badge>;
    }
    if (apiKey.expiresAt) {
      const expiryDate = new Date(apiKey.expiresAt);
      if (!isNaN(expiryDate.getTime()) && expiryDate < new Date()) {
        return <Badge variant="destructive">Expired</Badge>;
      }
    }
    return <Badge variant="default" className="bg-green-500">Active</Badge>;
  };

  const getPermissionsBadge = (permissions: string[]) => {
    if (permissions.includes('*')) {
      return <Badge variant="destructive">Full Access</Badge>;
    }
    if (permissions.includes('admin:*')) {
      return <Badge variant="outline">Admin Access</Badge>;
    }
    return <Badge variant="secondary">{permissions.length} Permissions</Badge>;
  };

  if (keysLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">API Keys</h1>
          <p className="text-gray-600">Manage API keys for system integration</p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="api-keys-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">API Keys</h1>
          <p className="text-gray-600">Manage API keys for system integration and third-party access</p>
        </div>
        
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-api-key">
              <Plus className="h-4 w-4 mr-2" />
              Create API Key
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New API Key</DialogTitle>
              <DialogDescription>
                Generate a new API key with specific permissions for integration purposes.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              <div className="grid gap-4">
                <div>
                  <Label htmlFor="api-key-name">Name *</Label>
                  <Input
                    id="api-key-name"
                    data-testid="input-api-key-name"
                    placeholder="e.g., CRM Integration, Analytics Dashboard"
                    value={newApiKey.name}
                    onChange={(e) => setNewApiKey(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="api-key-description">Description</Label>
                  <Textarea
                    id="api-key-description"
                    data-testid="textarea-api-key-description"
                    placeholder="Optional description of what this API key will be used for..."
                    value={newApiKey.description}
                    onChange={(e) => setNewApiKey(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="api-key-expiry">Expiration Date (Optional)</Label>
                  <Input
                    id="api-key-expiry"
                    data-testid="input-api-key-expiry"
                    type="datetime-local"
                    value={newApiKey.expiresAt}
                    onChange={(e) => setNewApiKey(prev => ({ ...prev, expiresAt: e.target.value }))}
                  />
                  <p className="text-sm text-gray-500 mt-1">Leave empty for permanent API key</p>
                </div>
              </div>

              <div>
                <Label className="text-base font-medium">Permissions *</Label>
                <p className="text-sm text-gray-500 mb-4">Select the specific endpoints this API key can access</p>
                
                <div className="space-y-4">
                  {Object.entries(PERMISSION_CATEGORIES).map(([category, permissions]) => (
                    <div key={category} className="border rounded-lg p-4">
                      <h4 className="font-medium mb-2">{category}</h4>
                      <div className="grid grid-cols-1 gap-2">
                        {permissions.map((permission) => (
                          <div key={permission} className="flex items-center space-x-2">
                            <Checkbox
                              data-testid={`checkbox-permission-${permission}`}
                              id={`permission-${permission}`}
                              checked={newApiKey.permissions.includes(permission)}
                              onCheckedChange={(checked) => handlePermissionToggle(permission, checked as boolean)}
                            />
                            <Label htmlFor={`permission-${permission}`} className="text-sm font-mono">
                              {permission}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button 
                  data-testid="button-submit-create-api-key"
                  onClick={handleCreateApiKey}
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? "Creating..." : "Create API Key"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Security notice */}
      <Alert className="border-blue-200 bg-blue-50">
        <Shield className="h-4 w-4 text-blue-600" />
        <AlertDescription>
          <p className="text-sm text-blue-800">
            <strong>Security Note:</strong> API keys are securely hashed and cannot be retrieved after creation. 
            Only the prefix is stored for identification. If you lose your key, you'll need to create a new one.
          </p>
        </AlertDescription>
      </Alert>

      {/* Show newly created API key */}
      {showKeyValue && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription>
            <div className="space-y-2">
              <p className="font-medium text-green-800">API Key Created Successfully!</p>
              <p className="text-sm text-green-700">
                This is your new API key. Store it securely - you won't be able to see it again.
              </p>
              <div className="flex items-center gap-2 mt-2">
                <code className="bg-white px-2 py-1 rounded text-sm font-mono border flex-1">
                  {showKeyValue}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(showKeyValue, "API Key")}
                  data-testid="button-copy-new-api-key"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowKeyValue(null)}
                className="mt-2"
              >
                <EyeOff className="h-4 w-4 mr-2" />
                Hide Key
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="keys" className="space-y-6">
        <TabsList>
          <TabsTrigger value="keys">API Keys ({apiKeys.length})</TabsTrigger>
          <TabsTrigger value="analytics">Usage Analytics</TabsTrigger>
          <TabsTrigger value="testing">API Testing</TabsTrigger>
        </TabsList>

        <TabsContent value="keys" className="space-y-4">
          {apiKeys.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <Key className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No API Keys</h3>
                <p className="text-gray-500 mb-4">
                  Create your first API key to enable third-party integrations and programmatic access.
                </p>
                <Button onClick={() => setShowCreateDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create First API Key
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name & Description</TableHead>
                    <TableHead>Permissions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Last Used</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apiKeys.map((apiKey) => (
                    <TableRow key={apiKey.id} data-testid={`row-api-key-${apiKey.id}`}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{apiKey.name}</p>
                          {apiKey.description && (
                            <p className="text-sm text-gray-500">{apiKey.description}</p>
                          )}
                          <div className="flex items-center gap-2 mt-1">
                            <code className="text-xs text-gray-600 font-mono bg-gray-100 px-2 py-1 rounded">
                              {apiKey.keyPrefix || apiKey.key_prefix || 'eva_live_***'}
                            </code>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2"
                              onClick={() => {
                                const prefix = apiKey.keyPrefix || apiKey.key_prefix || 'eva_live_***';
                                copyToClipboard(prefix, "Key Prefix");
                              }}
                              title="Copy key prefix"
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getPermissionsBadge(apiKey.permissions)}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {getStatusBadge(apiKey)}
                          {apiKey.expiresAt && (
                            <p className="text-xs text-gray-500">
                              Expires: {formatSafeDate(apiKey.expiresAt, 'MMM d, yyyy')}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p className="font-medium">{(apiKey.totalRequests || 0).toLocaleString()}</p>
                          <p className="text-gray-500">requests</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p>{formatSafeDistanceToNow(apiKey.lastUsedAt)}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p>{formatSafeDate(apiKey.createdAt, 'MMM d, yyyy')}</p>
                          <p className="text-gray-500">{formatSafeDate(apiKey.createdAt, 'h:mm a')}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedApiKeyForUsage(apiKey.id);
                              setShowUsageDialog(true);
                            }}
                            data-testid={`button-view-usage-${apiKey.id}`}
                            title="View Usage Analytics"
                          >
                            <BarChart3 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleStatusMutation.mutate({ 
                              keyId: apiKey.id, 
                              isActive: !apiKey.isActive 
                            })}
                            data-testid={`button-toggle-status-${apiKey.id}`}
                            title={apiKey.isActive ? "Deactivate" : "Activate"}
                          >
                            {apiKey.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                          
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                data-testid={`button-more-${apiKey.id}`}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem 
                                onClick={() => setConfirmRegenerateId(apiKey.id)}
                                className="text-yellow-600"
                              >
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Regenerate Key
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => deleteMutation.mutate(apiKey.id)}
                                className="text-red-600"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete Key
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Usage Analytics
              </CardTitle>
              <CardDescription>
                Track API usage patterns and performance metrics across all keys
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Activity className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p>Detailed analytics coming soon...</p>
                <p className="text-sm">Track requests, response times, and usage patterns</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="testing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                API Testing
              </CardTitle>
              <CardDescription>
                Test your API keys and verify authentication
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Key className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p>API testing interface coming soon...</p>
                <p className="text-sm">Test endpoints and validate API key authentication</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Regenerate Confirmation Dialog */}
      {confirmRegenerateId && (
        <Dialog open={!!confirmRegenerateId} onOpenChange={() => setConfirmRegenerateId(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Regenerate API Key</DialogTitle>
              <DialogDescription>
                <Alert className="border-yellow-200 bg-yellow-50 mt-3">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription>
                    <p className="text-sm text-yellow-800">
                      <strong>Warning:</strong> This will permanently invalidate the current API key. 
                      Any applications using the old key will stop working immediately.
                    </p>
                  </AlertDescription>
                </Alert>
                <p className="mt-4">
                  Are you sure you want to regenerate this API key? You'll receive a new key that must be updated in all your integrations.
                </p>
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-3 mt-4">
              <Button
                variant="outline"
                onClick={() => setConfirmRegenerateId(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  regenerateMutation.mutate(confirmRegenerateId);
                  setConfirmRegenerateId(null);
                }}
              >
                Regenerate Key
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Usage Details Dialog */}
      <Dialog open={showUsageDialog} onOpenChange={setShowUsageDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>API Usage Details</DialogTitle>
            <DialogDescription>
              Recent requests and usage statistics for the selected API key
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {usageData?.usage?.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Endpoint</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Response Time</TableHead>
                    <TableHead>IP Address</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usageData.usage.slice(0, 50).map((usage) => (
                    <TableRow key={usage.id}>
                      <TableCell className="text-sm">
                        {format(new Date(usage.timestamp), 'MMM d, h:mm:ss a')}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {usage.endpoint}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{usage.method}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={usage.statusCode < 400 ? "default" : "destructive"}>
                          {usage.statusCode}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {usage.responseTime}ms
                      </TableCell>
                      <TableCell className="text-sm font-mono">
                        {usage.ipAddress || 'N/A'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Clock className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                <p>No usage data available</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}