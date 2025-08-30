import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Code, Lock, Globe, Clock, Download, FileText, FileJson, FileCode2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ApiDocs() {
  const baseUrl = window.location.origin;

  const endpoints = [
    {
      id: 'all-contacts',
      method: 'GET',
      path: '/api/external/contacts',
      description: 'Retrieve all GHL contacts with their associated tasks from meetings',
      auth: 'Bearer token (API Key)',
      permission: 'contacts:read',
      params: [
        { name: 'withTasksOnly', type: 'query', required: false, description: 'Filter to only show contacts with tasks (true/false)' }
      ],
      response: {
        success: {
          success: true,
          data: {
            totalContacts: 25,
            contactsWithTasks: 12,
            contacts: [
              {
                id: 1,
                ghlContactId: "contact_123",
                firstName: "John",
                lastName: "Doe",
                email: "john@example.com",
                phone: "+1234567890",
                companyName: "Acme Corp",
                tags: ["client", "vip"],
                totalMeetings: 3,
                meetingsWithTasks: 2,
                tasksByMeeting: [
                  {
                    meeting: {
                      id: 3314,
                      title: "Strategy Session",
                      startTime: "2024-01-01T10:00:00Z",
                      duration: 60,
                      zoomMeetingId: "12345678901"
                    },
                    keyTasks: {
                      keyTasks: [
                        {
                          task: "Follow up on proposal",
                          priority: "high"
                        }
                      ]
                    },
                    analysisDate: "2024-01-01T11:00:00Z",
                    completionStatus: "completed"
                  }
                ]
              }
            ]
          }
        },
        error: {
          success: false,
          error: "Failed to fetch contacts with tasks"
        }
      }
    },
    {
      id: 'meeting-tasks',
      method: 'GET',
      path: '/api/external/meetings/:meetingId/tasks-and-contacts',
      description: 'Retrieve key tasks and associated GHL contacts for a specific meeting',
      auth: 'Bearer token (API Key)',
      permission: 'meetings:metadata:read',
      params: [
        { name: 'meetingId', type: 'path', required: true, description: 'The meeting ID (numeric)' }
      ],
      response: {
        success: {
          success: true,
          data: {
            meeting: {
              id: 3314,
              title: "Meeting Title",
              startTime: "2024-01-01T10:00:00Z",
              duration: 60,
              participants: ["participant@example.com"],
              zoomMeetingId: "12345678901"
            },
            keyTasks: {
              keyTasks: [
                {
                  task: "Task description",
                  status: "pending",
                  priority: "high"
                }
              ],
              talentWorkHours: "9-5",
              talentWorkTimezone: "EST"
            },
            ghlContacts: [
              {
                id: 1,
                ghlContactId: "contact_123",
                firstName: "John",
                lastName: "Doe",
                email: "john@example.com",
                linkInfo: {
                  relationshipType: "client",
                  confidenceScore: 0.95
                }
              }
            ],
            analysisInfo: {
              id: 1,
              completionStatus: "completed",
              createdAt: "2024-01-01T10:00:00Z"
            }
          }
        },
        error: {
          success: false,
          error: "Meeting not found"
        }
      }
    },
    {
      id: 'zoom-tasks',
      method: 'GET',
      path: '/api/external/meetings/by-zoom-id/:zoomMeetingId/tasks-and-contacts',
      description: 'Retrieve key tasks and GHL contacts using Zoom Meeting ID',
      auth: 'Bearer token (API Key)',
      permission: 'meetings:metadata:read',
      params: [
        { name: 'zoomMeetingId', type: 'path', required: true, description: 'The Zoom Meeting ID (string)' }
      ],
      response: {
        success: {
          success: true,
          data: {
            meeting: {
              id: 3314,
              title: "Meeting Title",
              startTime: "2024-01-01T10:00:00Z",
              zoomMeetingId: "84952486890"
            },
            keyTasks: {
              keyTasks: [],
              talentWorkHours: null,
              talentWorkTimezone: null
            },
            ghlContacts: [],
            analysisInfo: null
          }
        },
        error: {
          success: false,
          error: "Meeting not found with the provided Zoom Meeting ID"
        }
      }
    },
    {
      id: 'contact-tasks',
      method: 'GET',
      path: '/api/external/contacts/:ghlContactId/all-tasks',
      description: 'Retrieve all key tasks from all meetings for a GHL contact',
      auth: 'Bearer token (API Key)',
      permission: 'contacts:read',
      params: [
        { name: 'ghlContactId', type: 'path', required: true, description: 'The GHL Contact ID (string)' }
      ],
      response: {
        success: {
          success: true,
          data: {
            contact: {
              id: 1,
              ghlContactId: "contact_123",
              firstName: "John",
              lastName: "Doe",
              email: "john@example.com",
              companyName: "Acme Corp"
            },
            totalMeetings: 5,
            meetingsWithTasks: 3,
            allTasksByMeeting: [
              {
                meeting: {
                  id: 3314,
                  title: "Strategy Session",
                  startTime: "2024-01-01T10:00:00Z"
                },
                keyTasks: {
                  keyTasks: [
                    {
                      task: "Follow up on proposal",
                      priority: "high"
                    }
                  ]
                },
                analysisDate: "2024-01-01T11:00:00Z",
                completionStatus: "completed"
              }
            ]
          }
        },
        error: {
          success: false,
          error: "Contact not found"
        }
      }
    }
  ];

  // Download functionality
  const downloadAsJSON = () => {
    const apiDoc = {
      title: "EVA External API Documentation",
      version: "1.0.0",
      baseUrl: baseUrl,
      authentication: {
        type: "Bearer Token",
        format: "eva_live_YOUR_API_KEY",
        header: "Authorization"
      },
      endpoints: endpoints.map(endpoint => ({
        method: endpoint.method,
        path: endpoint.path,
        description: endpoint.description,
        permission: endpoint.permission,
        parameters: endpoint.params,
        responses: endpoint.response
      })),
      rateLimit: "100 requests per minute per API key",
      generatedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(apiDoc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eva-api-documentation.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadAsMarkdown = () => {
    const markdown = `# EVA External API Documentation

**Version:** 1.0.0  
**Base URL:** ${baseUrl}  
**Generated:** ${new Date().toLocaleDateString()}

## Authentication

All API requests require authentication using an API key.

**Request Header:**
\`\`\`
Authorization: Bearer eva_live_YOUR_API_KEY
\`\`\`

## Rate Limiting

API requests are subject to rate limiting: **100 requests per minute per API key**.

## Endpoints

${endpoints.map(endpoint => `
### ${endpoint.method} ${endpoint.path}

**Description:** ${endpoint.description}  
**Permission Required:** \`${endpoint.permission}\`

#### Parameters

${endpoint.params.map(param => `
- **${param.name}** (${param.type})${param.required ? ' *required*' : ''}: ${param.description}
`).join('')}

#### Success Response (200 OK)

\`\`\`json
${JSON.stringify(endpoint.response.success, null, 2)}
\`\`\`

#### Error Response

\`\`\`json
${JSON.stringify(endpoint.response.error, null, 2)}
\`\`\`

---
`).join('')}

## Example Usage

### cURL
\`\`\`bash
curl -X GET "${baseUrl}/api/external/contacts?withTasksOnly=true" \\
  -H "Authorization: Bearer eva_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json"
\`\`\`

### JavaScript
\`\`\`javascript
const response = await fetch('${baseUrl}/api/external/contacts', {
  method: 'GET',
  headers: {
    'Authorization': 'Bearer eva_live_YOUR_API_KEY',
    'Content-Type': 'application/json'
  }
});

const data = await response.json();
console.log(data);
\`\`\`
`;

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eva-api-documentation.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadAsText = () => {
    const textDoc = `EVA EXTERNAL API DOCUMENTATION
========================================

Version: 1.0.0
Base URL: ${baseUrl}
Generated: ${new Date().toLocaleDateString()}

AUTHENTICATION
--------------
All API requests require authentication using an API key.
Header: Authorization: Bearer eva_live_YOUR_API_KEY

RATE LIMITING
-------------
100 requests per minute per API key

ENDPOINTS
---------

${endpoints.map(endpoint => `
${endpoint.method} ${endpoint.path}
Description: ${endpoint.description}
Permission: ${endpoint.permission}

Parameters:
${endpoint.params.map(param => `  - ${param.name} (${param.type})${param.required ? ' *required*' : ''}: ${param.description}`).join('\n')}

Success Response (200 OK):
${JSON.stringify(endpoint.response.success, null, 2)}

Error Response:
${JSON.stringify(endpoint.response.error, null, 2)}

${'='.repeat(50)}
`).join('')}

EXAMPLE USAGE
-------------

cURL:
curl -X GET "${baseUrl}/api/external/contacts?withTasksOnly=true" \\
  -H "Authorization: Bearer eva_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json"

JavaScript:
const response = await fetch('${baseUrl}/api/external/contacts', {
  method: 'GET',
  headers: {
    'Authorization': 'Bearer eva_live_YOUR_API_KEY',
    'Content-Type': 'application/json'
  }
});

const data = await response.json();
console.log(data);
`;

    const blob = new Blob([textDoc], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eva-api-documentation.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const MethodBadge = ({ method }: { method: string }) => {
    const colors = {
      GET: 'bg-green-500',
      POST: 'bg-blue-500',
      PUT: 'bg-yellow-500',
      DELETE: 'bg-red-500'
    };
    return (
      <Badge className={`${colors[method as keyof typeof colors]} text-white`}>
        {method}
      </Badge>
    );
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      {/* Header */}
      <div className="mb-8 flex justify-between items-start">
        <div>
          <h1 className="text-4xl font-bold mb-2">External API Documentation</h1>
          <p className="text-muted-foreground text-lg">
            REST API endpoints for accessing meeting analysis data
          </p>
        </div>
        
        {/* Download Buttons */}
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={downloadAsJSON}
            className="flex items-center gap-2"
            data-testid="button-download-json"
          >
            <FileJson className="h-4 w-4" />
            JSON
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={downloadAsMarkdown}
            className="flex items-center gap-2"
            data-testid="button-download-markdown"
          >
            <FileText className="h-4 w-4" />
            Markdown
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={downloadAsText}
            className="flex items-center gap-2"
            data-testid="button-download-text"
          >
            <FileCode2 className="h-4 w-4" />
            Text
          </Button>
        </div>
      </div>

      {/* Base URL */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Base URL
          </CardTitle>
        </CardHeader>
        <CardContent>
          <code className="bg-muted px-3 py-2 rounded text-sm block">
            {baseUrl}
          </code>
        </CardContent>
      </Card>

      {/* Authentication */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Authentication
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>All API requests require authentication using an API key.</p>
          <div className="bg-muted p-4 rounded-lg">
            <p className="font-semibold mb-2">Request Header:</p>
            <code className="text-sm">Authorization: Bearer eva_live_YOUR_API_KEY</code>
          </div>
          <Alert>
            <AlertDescription>
              API keys can be generated from the API Keys management page with appropriate permissions.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Endpoints */}
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold">Endpoints</h2>
        
        {endpoints.map((endpoint) => (
          <Card key={endpoint.id} className="overflow-hidden">
            <CardHeader className="bg-muted/50">
              <div className="flex items-center gap-3">
                <MethodBadge method={endpoint.method} />
                <code className="text-sm font-mono flex-1">{endpoint.path}</code>
                <Badge variant="outline">
                  <Lock className="h-3 w-3 mr-1" />
                  {endpoint.permission}
                </Badge>
              </div>
              <CardDescription className="mt-2">
                {endpoint.description}
              </CardDescription>
            </CardHeader>
            
            <CardContent className="pt-6">
              <Tabs defaultValue="params" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="params">Parameters</TabsTrigger>
                  <TabsTrigger value="success">Success Response</TabsTrigger>
                  <TabsTrigger value="error">Error Response</TabsTrigger>
                </TabsList>
                
                {/* Parameters */}
                <TabsContent value="params" className="space-y-4">
                  <div className="space-y-2">
                    {endpoint.params.map((param) => (
                      <div key={param.name} className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <code className="font-semibold">{param.name}</code>
                            <Badge variant="outline" className="text-xs">
                              {param.type}
                            </Badge>
                            {param.required && (
                              <Badge variant="destructive" className="text-xs">
                                required
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {param.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
                
                {/* Success Response */}
                <TabsContent value="success">
                  <div className="bg-muted p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-green-500 text-white">200 OK</Badge>
                      <span className="text-sm text-muted-foreground">application/json</span>
                    </div>
                    <pre className="text-xs overflow-x-auto">
                      {JSON.stringify(endpoint.response.success, null, 2)}
                    </pre>
                  </div>
                </TabsContent>
                
                {/* Error Response */}
                <TabsContent value="error">
                  <div className="space-y-4">
                    <div className="bg-muted p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="destructive">404 Not Found</Badge>
                        <span className="text-sm text-muted-foreground">application/json</span>
                      </div>
                      <pre className="text-xs overflow-x-auto">
                        {JSON.stringify(endpoint.response.error, null, 2)}
                      </pre>
                    </div>
                    
                    <div className="bg-muted p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="destructive">401 Unauthorized</Badge>
                        <span className="text-sm text-muted-foreground">application/json</span>
                      </div>
                      <pre className="text-xs overflow-x-auto">
{JSON.stringify({
  error: "API key required",
  message: "Please provide a valid API key in the Authorization header"
}, null, 2)}
                      </pre>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Rate Limiting */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Rate Limiting
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            API requests are subject to rate limiting based on your API key configuration. 
            Default limit is 100 requests per minute per API key.
          </p>
        </CardContent>
      </Card>

      {/* Code Examples */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            Example Usage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="curl">
            <TabsList>
              <TabsTrigger value="curl">cURL</TabsTrigger>
              <TabsTrigger value="javascript">JavaScript</TabsTrigger>
            </TabsList>
            
            <TabsContent value="curl" className="mt-4">
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
{`curl -X GET "${baseUrl}/api/external/meetings/3314/tasks-and-contacts" \\
  -H "Authorization: Bearer eva_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json"`}
              </pre>
            </TabsContent>
            
            <TabsContent value="javascript" className="mt-4">
              <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
{`const response = await fetch('${baseUrl}/api/external/meetings/3314/tasks-and-contacts', {
  method: 'GET',
  headers: {
    'Authorization': 'Bearer eva_live_YOUR_API_KEY',
    'Content-Type': 'application/json'
  }
});

const data = await response.json();
console.log(data);`}
              </pre>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}