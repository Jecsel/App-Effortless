import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, Database, Server, Zap, RefreshCw } from 'lucide-react';

interface LogEntry {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error' | 'critical';
  message: string;
  context?: any;
  url?: string;
  method?: string;
  statusCode?: number;
  duration?: number;
}

interface DebugStats {
  total: number;
  byLevel: Record<string, number>;
  recentErrors: LogEntry[];
  topErrors: Array<{ message: string; count: number }>;
  averageResponseTime: number;
}

interface SystemMetrics {
  timestamp: string;
  system: {
    uptime: number;
    memory: any;
    cpu: any;
  };
  application: {
    requestsPerMinute: number;
    averageResponseTime: number;
    errorRate: number;
    activeConnections: number;
  };
  database: any;
}

export function ProductionDebugPanel() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<DebugStats | null>(null);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<string>('all');

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const levelParam = selectedLevel !== 'all' ? `?level=${selectedLevel}&limit=100` : '?limit=100';
      const response = await fetch(`/api/debug/logs${levelParam}`);
      const data = await response.json();
      setLogs(data.logs || []);
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/debug/stats');
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const fetchMetrics = async () => {
    try {
      const response = await fetch('/api/debug/metrics');
      if (!response.ok) {
        console.warn('Metrics endpoint error:', response.status);
        setMetrics(null);
        return;
      }
      const data = await response.json();
      setMetrics(data);
    } catch (error) {
      console.error('Failed to fetch metrics:', error);
      setMetrics(null);
    }
  };

  const clearLogs = async () => {
    try {
      await fetch('/api/debug/logs', { method: 'DELETE' });
      await fetchLogs();
    } catch (error) {
      console.error('Failed to clear logs:', error);
    }
  };

  const testLogging = async (level: string) => {
    try {
      await fetch('/api/debug/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level,
          message: `Test ${level} message`,
          context: { test: true, timestamp: new Date().toISOString() }
        })
      });
      await fetchLogs();
      await fetchStats();
    } catch (error) {
      console.error('Failed to test logging:', error);
    }
  };

  const refreshAll = async () => {
    await Promise.all([fetchLogs(), fetchStats(), fetchMetrics()]);
  };

  useEffect(() => {
    refreshAll();
    
    // TEMPORARILY DISABLED - Auto-refresh every 30 seconds
    // const interval = setInterval(refreshAll, 30000);
    // return () => clearInterval(interval);
  }, [selectedLevel]);

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'debug': return 'bg-gray-100 text-gray-800';
      case 'info': return 'bg-blue-100 text-blue-800';
      case 'warn': return 'bg-yellow-100 text-yellow-800';
      case 'error': return 'bg-red-100 text-red-800';
      case 'critical': return 'bg-red-600 text-white';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const formatUptime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const formatMemory = (bytes: number) => {
    return `${Math.round(bytes / 1024 / 1024)}MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Production Debug Panel</h2>
          <p className="text-gray-600">Monitor application performance and debug issues</p>
        </div>
        <Button onClick={refreshAll} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="errors">Errors</TabsTrigger>
          <TabsTrigger value="testing">Testing</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {stats && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Log Entries</CardTitle>
                  <Database className="h-4 w-4 text-gray-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.total}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
                  <Clock className="h-4 w-4 text-gray-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{Math.round(stats.averageResponseTime)}ms</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Recent Errors</CardTitle>
                  <AlertCircle className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.recentErrors.length}</div>
                </CardContent>
              </Card>
            </div>
          )}

          {stats && (
            <Card>
              <CardHeader>
                <CardTitle>Log Level Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(stats.byLevel).map(([level, count]) => (
                    <Badge key={level} className={getLevelColor(level)}>
                      {level}: {count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <div className="flex items-center gap-4">
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="border rounded px-3 py-2"
            >
              <option value="all">All Levels</option>
              <option value="debug">Debug</option>
              <option value="info">Info</option>
              <option value="warn">Warning</option>
              <option value="error">Error</option>
              <option value="critical">Critical</option>
            </select>
            
            <Button onClick={clearLogs} variant="outline" size="sm">
              Clear Logs
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Log Entries</CardTitle>
              <CardDescription>
                Showing {logs.length} log entries
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {logs.map((log, index) => (
                  <div key={index} className="border rounded p-3 text-sm">
                    <div className="flex items-center justify-between mb-2">
                      <Badge className={getLevelColor(log.level)}>
                        {log.level.toUpperCase()}
                      </Badge>
                      <span className="text-gray-500 text-xs">
                        {formatTimestamp(log.timestamp)}
                      </span>
                    </div>
                    
                    <div className="font-medium mb-1">{log.message}</div>
                    
                    {log.url && (
                      <div className="text-gray-600">
                        {log.method} {log.url}
                        {log.statusCode && ` → ${log.statusCode}`}
                        {log.duration && ` (${log.duration}ms)`}
                      </div>
                    )}
                    
                    {log.context && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-gray-500">Context</summary>
                        <pre className="text-xs bg-gray-50 p-2 rounded mt-1 overflow-x-auto">
                          {JSON.stringify(log.context, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="metrics" className="space-y-4">
          {metrics && metrics.system ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>System Metrics</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span>Uptime:</span>
                    <span>{formatUptime(metrics.system?.uptime || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Memory Used:</span>
                    <span>{formatMemory(metrics.system?.memory?.heapUsed || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Memory Total:</span>
                    <span>{formatMemory(metrics.system?.memory?.heapTotal || 0)}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Application Metrics</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span>Requests/min:</span>
                    <span>{metrics.application?.requestsPerMinute || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Avg Response Time:</span>
                    <span>{Math.round(metrics.application?.averageResponseTime || 0)}ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Error Rate:</span>
                    <span>{(metrics.application?.errorRate || 0).toFixed(1)}%</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>System Metrics</CardTitle>
                <CardDescription>
                  Metrics are currently unavailable
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600">
                  System metrics endpoint is not responding. Basic monitoring is still available through logs and stats.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="errors" className="space-y-4">
          {stats && stats.recentErrors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recent Errors</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {stats.recentErrors.map((error, index) => (
                    <div key={index} className="border rounded p-3 text-sm">
                      <div className="flex items-center justify-between mb-2">
                        <Badge className="bg-red-100 text-red-800">
                          {error.level.toUpperCase()}
                        </Badge>
                        <span className="text-gray-500 text-xs">
                          {formatTimestamp(error.timestamp)}
                        </span>
                      </div>
                      <div className="font-medium">{error.message}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {stats && stats.topErrors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Top Error Messages</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {stats.topErrors.map((error, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-sm">{error.message}</span>
                      <Badge variant="outline">{error.count}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="testing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Test Logging Levels</CardTitle>
              <CardDescription>
                Generate test log entries to verify logging functionality
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {['debug', 'info', 'warn', 'error', 'critical'].map((level) => (
                  <Button
                    key={level}
                    onClick={() => testLogging(level)}
                    variant="outline"
                    size="sm"
                    className={getLevelColor(level)}
                  >
                    Test {level.charAt(0).toUpperCase() + level.slice(1)}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}