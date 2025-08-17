import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  AlertCircle, 
  CheckCircle, 
  XCircle, 
  Activity, 
  Database, 
  Brain, 
  Zap, 
  RefreshCw,
  Download,
  Trash2,
  Play
} from 'lucide-react';
import { queryClient } from '@/lib/queryClient';

interface DebugLog {
  timestamp: string;
  category: string;
  level: string;
  component: string;
  action: string;
  message: string;
  metadata?: Record<string, any>;
  duration?: number;
  success?: boolean;
}

interface SystemHealth {
  status: 'healthy' | 'degraded' | 'critical';
  issues: string[];
  metrics: Record<string, any>;
  additionalMetrics?: {
    recentSyncs: number;
    recentAnalyses: number;
    tradieVASessions: number;
    timestamp: string;
  };
}

interface AutomationStats {
  meetings: { total: number; recent24h: number };
  transcripts: { total: number; recent24h: number };
  analyses: { total: number; completed: number; completionRate: number };
  sharedLinks: { total: number; active: number };
  timestamp: string;
}

export default function DebugMonitor() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch debug logs
  const { data: debugLogs, refetch: refetchLogs } = useQuery<{ logs: DebugLog[]; count: number }>({
    queryKey: ['/api/debug/logs', selectedCategory, selectedLevel],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedLevel !== 'all') params.append('level', selectedLevel);
      params.append('limit', '200');
      
      const response = await fetch(`/api/debug/logs?${params}`);
      if (!response.ok) throw new Error('Failed to fetch debug logs');
      return response.json();
    },
    refetchInterval: autoRefresh ? 5000 : false
  });

  // Fetch system health
  const { data: health } = useQuery<SystemHealth>({
    queryKey: ['/api/debug/health'],
    refetchInterval: autoRefresh ? 10000 : false
  });

  // Fetch automation stats
  const { data: stats } = useQuery<AutomationStats>({
    queryKey: ['/api/debug/automation-stats'],
    refetchInterval: autoRefresh ? 30000 : false
  });

  // Fetch error patterns
  const { data: errors } = useQuery<{
    patterns: Array<{ pattern: string; count: number }>;
    critical: DebugLog[];
  }>({
    queryKey: ['/api/debug/errors'],
    refetchInterval: autoRefresh ? 15000 : false
  });

  // Fetch performance stats
  const { data: performance } = useQuery<{
    stats: Record<string, { avg: number; min: number; max: number; count: number }>;
  }>({
    queryKey: ['/api/debug/performance'],
    refetchInterval: autoRefresh ? 20000 : false
  });

  const handleExport = async () => {
    try {
      const response = await fetch('/api/debug/export');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `debug-logs-${Date.now()}.json`;
      a.click();
    } catch (error) {
      console.error('Failed to export logs:', error);
    }
  };

  const handleClear = async () => {
    if (!confirm('Are you sure you want to clear all debug logs?')) return;
    
    try {
      await fetch('/api/debug/clear', { method: 'POST' });
      queryClient.invalidateQueries({ queryKey: ['/api/debug'] });
    } catch (error) {
      console.error('Failed to clear logs:', error);
    }
  };

  const handleTestLogs = async () => {
    try {
      await fetch('/api/debug/test', { method: 'POST' });
      setTimeout(() => refetchLogs(), 500);
    } catch (error) {
      console.error('Failed to generate test logs:', error);
    }
  };

  const getHealthIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'degraded':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
      case 'critical':
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Activity className="h-5 w-5" />;
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'debug': return 'secondary';
      case 'info': return 'default';
      case 'warn': return 'outline';
      case 'error': return 'destructive';
      case 'critical': return 'destructive';
      default: return 'default';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'zoom_sync': return <RefreshCw className="h-4 w-4" />;
      case 'ai_analysis': return <Brain className="h-4 w-4" />;
      case 'database': return <Database className="h-4 w-4" />;
      case 'performance': return <Zap className="h-4 w-4" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Debug Monitor</h1>
          <p className="text-muted-foreground">Real-time system monitoring and debugging</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={autoRefresh ? 'default' : 'outline'}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${autoRefresh ? 'animate-spin' : ''}`} />
            {autoRefresh ? 'Auto' : 'Manual'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          {process.env.NODE_ENV !== 'production' && (
            <>
              <Button variant="outline" size="sm" onClick={handleTestLogs}>
                <Play className="h-4 w-4 mr-2" />
                Test
              </Button>
              <Button variant="destructive" size="sm" onClick={handleClear}>
                <Trash2 className="h-4 w-4 mr-2" />
                Clear
              </Button>
            </>
          )}
        </div>
      </div>

      {/* System Health */}
      {health && (
        <Alert className={
          health.status === 'critical' ? 'border-red-500' :
          health.status === 'degraded' ? 'border-yellow-500' :
          'border-green-500'
        }>
          <div className="flex items-center gap-2">
            {getHealthIcon(health.status)}
            <AlertTitle>System Status: {health.status.toUpperCase()}</AlertTitle>
          </div>
          {health.issues.length > 0 && (
            <AlertDescription className="mt-2">
              <ul className="list-disc list-inside space-y-1">
                {health.issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </AlertDescription>
          )}
        </Alert>
      )}

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Meetings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.meetings.total}</div>
              <p className="text-xs text-muted-foreground">
                +{stats.meetings.recent24h} in 24h
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Transcripts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.transcripts.total}</div>
              <p className="text-xs text-muted-foreground">
                +{stats.transcripts.recent24h} in 24h
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Analyses</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.analyses.completed}/{stats.analyses.total}</div>
              <Progress value={stats.analyses.completionRate} className="mt-2" />
              <p className="text-xs text-muted-foreground mt-1">
                {stats.analyses.completionRate}% complete
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Shared Links</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.sharedLinks.active}/{stats.sharedLinks.total}</div>
              <p className="text-xs text-muted-foreground">
                Active links
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Content Tabs */}
      <Tabs defaultValue="logs" className="space-y-4">
        <TabsList>
          <TabsTrigger value="logs">Logs</TabsTrigger>
          <TabsTrigger value="errors">Errors</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Debug Logs</CardTitle>
                <div className="flex gap-2">
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="zoom_sync">Zoom Sync</SelectItem>
                      <SelectItem value="ai_analysis">AI Analysis</SelectItem>
                      <SelectItem value="database">Database</SelectItem>
                      <SelectItem value="workflow">Workflow</SelectItem>
                      <SelectItem value="error">Errors</SelectItem>
                      <SelectItem value="performance">Performance</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  <Select value={selectedLevel} onValueChange={setSelectedLevel}>
                    <SelectTrigger className="w-[120px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Levels</SelectItem>
                      <SelectItem value="debug">Debug</SelectItem>
                      <SelectItem value="info">Info</SelectItem>
                      <SelectItem value="warn">Warning</SelectItem>
                      <SelectItem value="error">Error</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {debugLogs?.logs.map((log, i) => (
                    <div key={i} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {getCategoryIcon(log.category)}
                          <Badge variant={getLevelColor(log.level)}>
                            {log.level}
                          </Badge>
                          <Badge variant="outline">{log.component}</Badge>
                          <span className="text-sm text-muted-foreground">{log.action}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-sm">{log.message}</p>
                      {log.duration && (
                        <p className="text-xs text-muted-foreground">
                          Duration: {log.duration}ms
                        </p>
                      )}
                      {log.metadata && Object.keys(log.metadata).length > 0 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-muted-foreground">
                            Metadata
                          </summary>
                          <pre className="mt-1 p-2 bg-muted rounded overflow-x-auto">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="errors" className="space-y-4">
          {errors && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Error Patterns</CardTitle>
                  <CardDescription>Most common error patterns</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {errors.patterns.map((pattern, i) => (
                      <div key={i} className="flex justify-between items-center p-2 border rounded">
                        <span className="text-sm font-mono">{pattern.pattern}</span>
                        <Badge variant="destructive">{pattern.count}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {errors.critical.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Critical Errors</CardTitle>
                    <CardDescription>Recent critical errors requiring attention</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[400px]">
                      <div className="space-y-2">
                        {errors.critical.map((error, i) => (
                          <Alert key={i} variant="destructive">
                            <XCircle className="h-4 w-4" />
                            <AlertTitle>{error.component}: {error.action}</AlertTitle>
                            <AlertDescription>
                              <p>{error.message}</p>
                              <p className="text-xs mt-1">
                                {new Date(error.timestamp).toLocaleString()}
                              </p>
                            </AlertDescription>
                          </Alert>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="performance" className="space-y-4">
          {performance && (
            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
                <CardDescription>Operation timing statistics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(performance.stats).map(([key, stat]) => (
                    <div key={key} className="border rounded-lg p-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-mono text-sm">{key}</p>
                          <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                            <span>Avg: {stat.avg}ms</span>
                            <span>Min: {stat.min}ms</span>
                            <span>Max: {stat.max}ms</span>
                            <span>Count: {stat.count}</span>
                          </div>
                        </div>
                        {stat.avg > 5000 && (
                          <Badge variant="outline">Slow</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}