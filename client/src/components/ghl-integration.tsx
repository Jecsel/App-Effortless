import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Building2, 
  Users, 
  Target, 
  Link, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  AlertTriangle,
  Database,
  Zap,
  Calendar
} from "lucide-react";

interface GHLContact {
  id: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  companyName?: string;
  phone?: string;
  source?: string;
}

interface GHLOpportunity {
  id: number;
  name: string;
  monetaryValue?: number;
  status?: string;
  contactId?: number;
  expectedCloseDate?: string;
}

interface MeetingLink {
  id: number;
  contactId: number;
  relationshipType: string;
  confidenceScore: number;
  matchMethod: string;
  verifiedByUser: boolean;
  contact: {
    id: number;
    firstName?: string;
    lastName?: string;
    email?: string;
    companyName?: string;
  };
}

interface GHLSyncProgress {
  isActive: boolean;
  currentOperation: string;
  processed: number;
  total: number;
  contactsSynced: number;
  opportunitiesSynced: number;
  status: string;
}

export function GHLIntegration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [syncProgress, setSyncProgress] = useState<GHLSyncProgress>({
    isActive: false,
    currentOperation: '',
    processed: 0,
    total: 0,
    contactsSynced: 0,
    opportunitiesSynced: 0,
    status: ''
  });

  // Test GHL connection
  const testConnectionMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/ghl/test-connection');
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "✅ GHL Connected",
          description: data.message,
        });
      } else {
        toast({
          title: "❌ Connection Failed",
          description: data.message,
          variant: "destructive"
        });
      }
    },
    onError: (error) => {
      toast({
        title: "❌ Connection Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Sync contacts mutation
  const syncContactsMutation = useMutation({
    mutationFn: async () => {
      setSyncProgress(prev => ({ ...prev, isActive: true, currentOperation: 'Syncing contacts...', status: 'running' }));
      const response = await fetch('/api/ghl/sync-contacts', { method: 'POST' });
      return response.json();
    },
    onSuccess: (data) => {
      setSyncProgress(prev => ({ 
        ...prev, 
        isActive: false, 
        contactsSynced: data.contactsSynced,
        status: 'completed'
      }));
      
      if (data.success) {
        toast({
          title: "✅ Contacts Synced",
          description: `Successfully synced ${data.contactsSynced} contacts from GHL`,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/ghl/contacts'] });
      } else {
        toast({
          title: "❌ Sync Failed",
          description: data.message,
          variant: "destructive"
        });
      }
    },
    onError: (error) => {
      setSyncProgress(prev => ({ ...prev, isActive: false, status: 'error' }));
      toast({
        title: "❌ Sync Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Sync opportunities mutation
  const syncOpportunitiesMutation = useMutation({
    mutationFn: async () => {
      setSyncProgress(prev => ({ ...prev, isActive: true, currentOperation: 'Syncing opportunities...', status: 'running' }));
      const response = await fetch('/api/ghl/sync-opportunities', { method: 'POST' });
      return response.json();
    },
    onSuccess: (data) => {
      setSyncProgress(prev => ({ 
        ...prev, 
        isActive: false,
        opportunitiesSynced: data.opportunitiesSynced,
        status: 'completed'
      }));
      
      if (data.success) {
        toast({
          title: "✅ Opportunities Synced",
          description: `Successfully synced ${data.opportunitiesSynced} opportunities from GHL`,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/ghl/opportunities'] });
      } else {
        toast({
          title: "❌ Sync Failed",
          description: data.message,
          variant: "destructive"
        });
      }
    },
    onError: (error) => {
      setSyncProgress(prev => ({ ...prev, isActive: false, status: 'error' }));
      toast({
        title: "❌ Sync Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Auto-match meetings mutation
  const autoMatchMutation = useMutation({
    mutationFn: async () => {
      setSyncProgress(prev => ({ ...prev, isActive: true, currentOperation: 'Auto-matching meetings to contacts...', status: 'running' }));
      const response = await fetch('/api/ghl/auto-match-meetings', { method: 'POST' });
      return response.json();
    },
    onSuccess: (data) => {
      setSyncProgress(prev => ({ ...prev, isActive: false, status: 'completed' }));
      
      if (data.success) {
        toast({
          title: "Auto-matching Complete",
          description: `${data.successfulMatches} meetings matched (${data.highConfidenceMatches} high confidence, ${data.lowConfidenceMatches} medium confidence)`,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/meetings'] });
        queryClient.invalidateQueries({ queryKey: ['/api/ghl/matching-stats'] });
      } else {
        toast({
          title: "Auto-matching Info",
          description: data.message,
        });
      }
    },
    onError: (error) => {
      setSyncProgress(prev => ({ ...prev, isActive: false, status: 'error' }));
      toast({
        title: "Auto-matching Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Query matching statistics
  const { data: matchingStats } = useQuery({
    queryKey: ['/api/ghl/matching-stats'],
    enabled: true,
  });

  // Query GHL contacts
  const { data: contactsData } = useQuery({
    queryKey: ['/api/ghl/contacts'],
    enabled: true,
  });

  // Query GHL opportunities
  const { data: opportunitiesData } = useQuery({
    queryKey: ['/api/ghl/opportunities'],
    enabled: true,
  });

  const contacts = (contactsData as any) || [];
  const opportunities = (opportunitiesData as any)?.opportunities || [];
  const stats = (matchingStats as any)?.stats || null;

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            GoHighLevel Integration
          </CardTitle>
          <CardDescription>
            Connect your Zoom meetings with GoHighLevel CRM for automatic client matching and sales pipeline tracking.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={() => testConnectionMutation.mutate()}
            disabled={testConnectionMutation.isPending}
            variant="outline"
            className="w-full sm:w-auto"
          >
            {testConnectionMutation.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Testing Connection...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                Test GHL Connection
              </>
            )}
          </Button>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-500" />
              <span className="text-muted-foreground">Contacts:</span>
              <Badge variant="secondary">{contacts.length}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-green-500" />
              <span className="text-muted-foreground">Opportunities:</span>
              <Badge variant="secondary">{opportunities.length}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Link className="h-4 w-4 text-purple-500" />
              <span className="text-muted-foreground">Status:</span>
              <Badge variant="outline">Ready</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Email Matching Statistics */}
      {stats && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link className="h-5 w-5" />
              Email-Based Matching Statistics
            </CardTitle>
            <CardDescription>
              Performance metrics for automatic participant-to-contact matching using email addresses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <div className="text-2xl font-bold text-blue-600">{stats.totalMeetings}</div>
                <div className="text-sm text-muted-foreground">Total Meetings</div>
              </div>
              <div className="space-y-2">
                <div className="text-2xl font-bold text-green-600">{stats.linkedMeetings}</div>
                <div className="text-sm text-muted-foreground">Successfully Matched</div>
              </div>
              <div className="space-y-2">
                <div className="text-2xl font-bold text-amber-600">{stats.unlinkedMeetings}</div>
                <div className="text-sm text-muted-foreground">Not Yet Matched</div>
              </div>
              <div className="space-y-2">
                <div className="text-2xl font-bold text-purple-600">{stats.averageConfidence}%</div>
                <div className="text-sm text-muted-foreground">Avg Confidence</div>
              </div>
            </div>
            
            {stats.matchMethodBreakdown && Object.keys(stats.matchMethodBreakdown).length > 0 && (
              <div className="mt-6">
                <h4 className="text-sm font-medium mb-3">Matching Methods Used</h4>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(stats.matchMethodBreakdown).map(([method, count]) => (
                    <Badge key={method} variant="outline" className="capitalize">
                      {method}: {count as number}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Sync Operations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Data Synchronization
          </CardTitle>
          <CardDescription>
            Sync contacts and opportunities from GoHighLevel into your analytics system.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {syncProgress.isActive && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{syncProgress.currentOperation}</span>
                <span className="font-medium">
                  {syncProgress.processed > 0 && `${syncProgress.processed}/${syncProgress.total}`}
                </span>
              </div>
              <Progress 
                value={syncProgress.total > 0 ? (syncProgress.processed / syncProgress.total) * 100 : 0}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Contacts: {syncProgress.contactsSynced}</span>
                <span>Opportunities: {syncProgress.opportunitiesSynced}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button 
              onClick={() => syncContactsMutation.mutate()}
              disabled={syncProgress.isActive || syncContactsMutation.isPending}
              variant="default"
            >
              {syncContactsMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <Users className="h-4 w-4 mr-2" />
                  Sync Contacts
                </>
              )}
            </Button>

            <Button 
              onClick={() => syncOpportunitiesMutation.mutate()}
              disabled={syncProgress.isActive || syncOpportunitiesMutation.isPending}
              variant="default"
            >
              {syncOpportunitiesMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <Target className="h-4 w-4 mr-2" />
                  Sync Opportunities
                </>
              )}
            </Button>

            <Button 
              onClick={() => autoMatchMutation.mutate()}
              disabled={syncProgress.isActive || autoMatchMutation.isPending}
              variant="secondary"
            >
              {autoMatchMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Matching...
                </>
              ) : (
                <>
                  <Link className="h-4 w-4 mr-2" />
                  Auto-Match Meetings
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Calendar Integration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Calendar Integration & Validation
          </CardTitle>
          <CardDescription>
            Cross-reference Zoom meetings with GoHighLevel calendar appointments for enhanced matching accuracy.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Email-Based Matching</h4>
              <p className="text-sm text-muted-foreground">
                Primary method using participant email addresses with domain variations (Gmail, Yahoo, Outlook) - 95% confidence score.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Title + Calendar Matching</h4>
              <p className="text-sm text-muted-foreground">
                NEW: Uses GHL appointment titles and contactIds to match Zoom meeting titles for contact identification - 85% confidence.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Calendar Validation</h4>
              <p className="text-sm text-muted-foreground">
                Cross-referencing meeting times with GHL appointments - boosts confidence to 100%.
              </p>
            </div>
          </div>
          
          <div className="border rounded-lg p-4 bg-muted/50">
            <h4 className="text-sm font-medium mb-2">Enhanced Matching Process</h4>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Extract participant emails from Zoom meeting data</li>
              <li>Search GHL contacts using email variations and domain alternatives</li>
              <li><strong>NEW:</strong> Match Zoom meeting titles with GHL calendar appointment titles and contactIds</li>
              <li>Validate matches against scheduled calendar appointments (±30 minutes)</li>
              <li>Apply confidence scoring based on match method and calendar alignment</li>
              <li>Create verified participant-to-contact relationships</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* Recent Contacts */}
      {contacts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent GHL Contacts</CardTitle>
            <CardDescription>
              Contacts synced from your GoHighLevel CRM
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {contacts.slice(0, 10).map((contact: GHLContact) => (
                <div key={contact.id} className="flex items-center justify-between p-2 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-300">
                        {contact.firstName?.[0] || contact.email?.[0] || '?'}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">
                        {contact.firstName} {contact.lastName}
                        {contact.companyName && (
                          <span className="text-muted-foreground ml-2">({contact.companyName})</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">{contact.email}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {contact.source || 'Contact'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Opportunities */}
      {opportunities.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Opportunities</CardTitle>
            <CardDescription>
              Sales opportunities from your pipeline
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {opportunities.slice(0, 10).map((opportunity: GHLOpportunity) => (
                <div key={opportunity.id} className="flex items-center justify-between p-2 border rounded-lg">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">{opportunity.name}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {opportunity.monetaryValue && (
                        <span>${(opportunity.monetaryValue / 100).toLocaleString()}</span>
                      )}
                      {opportunity.expectedCloseDate && (
                        <span>• Due: {new Date(opportunity.expectedCloseDate).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {opportunity.status || 'Open'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Setup Instructions */}
      {contacts.length === 0 && opportunities.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 space-y-4">
            <AlertTriangle className="h-12 w-12 text-amber-500" />
            <div className="text-center space-y-2">
              <h3 className="text-lg font-semibold">Setup Required</h3>
              <p className="text-muted-foreground">
                Test your GHL connection and sync contacts to get started with automated meeting matching.
              </p>
            </div>
            <Button onClick={() => testConnectionMutation.mutate()} variant="default" className="mt-4">
              <Zap className="h-4 w-4 mr-2" />
              Get Started - Test Connection
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}