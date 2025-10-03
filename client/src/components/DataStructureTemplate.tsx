import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Code2, Database, FileJson, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function DataStructureTemplate() {
  const [isOpen, setIsOpen] = useState(false);

  const standardStructure = {
    value: "actual_value_here",
    dataSource: "ghl_crm | ai_analysis | form_input | imported | prefilled",
    confidence: "0-100",
    summary: "Brief explanation of the value/finding",
    metadata: {
      analysisPrompt: "The prompt used if AI-generated",
      sourceQuotes: [
        {
          quote: "Exact quote from transcript",
          timestamp: "00:01:23",
          speaker: "Speaker Name",
          confidence: 95,
          reason: "Why this quote supports the value"
        }
      ],
      aiModel: "claude-3-5-sonnet | gpt-4o",
      aiProvider: "anthropic | openai",
      analysisTimestamp: "2024-10-03T17:45:00Z",
      ghlData: {
        contactId: "ghl_contact_123",
        fieldId: "custom.field_name",
        syncedAt: "2024-10-03T17:45:00Z",
        originalValue: "Value from GHL before any processing"
      },
      lastModified: {
        timestamp: "2024-10-03T17:45:00Z",
        modifiedBy: "user_id | system",
        changeReason: "Manual edit | AI re-analysis | GHL sync"
      }
    }
  };

  const examples = {
    ghl_crm: {
      fullName: {
        value: "John Smith",
        dataSource: "ghl_crm",
        confidence: 100,
        summary: "Synced from GoHighLevel contact record",
        metadata: {
          ghlData: {
            contactId: "ghl_contact_ABC123",
            fieldId: "contact.name",
            syncedAt: "2024-10-03T16:30:00Z",
            originalValue: "John Smith"
          },
          lastModified: {
            timestamp: "2024-10-03T16:30:00Z",
            modifiedBy: "system",
            changeReason: "GHL sync"
          }
        }
      }
    },
    ai_analysis: {
      personality: {
        value: "Analytical, detail-oriented, methodical",
        dataSource: "ai_analysis",
        confidence: 75,
        summary: "The speaker demonstrates analytical thinking through systematic problem-solving approaches",
        metadata: {
          analysisPrompt: "Analyze personality traits from the transcript...",
          sourceQuotes: [
            {
              quote: "I always like to analyze the data before making decisions",
              timestamp: "00:05:43",
              speaker: "John Smith",
              confidence: 85,
              reason: "Shows analytical approach to decision making"
            }
          ],
          aiModel: "claude-3-5-sonnet",
          aiProvider: "anthropic",
          analysisTimestamp: "2024-10-03T17:00:00Z"
        }
      }
    },
    form_input: {
      email: {
        value: "john@example.com",
        dataSource: "form_input",
        confidence: 100,
        summary: "Manually entered by user",
        metadata: {
          lastModified: {
            timestamp: "2024-10-03T18:00:00Z",
            modifiedBy: "user_5",
            changeReason: "Manual edit"
          }
        }
      }
    }
  };

  return (
    <Card className="mb-6">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-0 hover:bg-transparent">
              <div className="flex items-center gap-2">
                <FileJson className="h-5 w-5" />
                <CardTitle>Data Structure Template</CardTitle>
              </div>
              <ChevronDown className={`h-5 w-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </Button>
          </CollapsibleTrigger>
          <CardDescription className="mt-2">
            Standardized JSON structure for all fields across Steps 1-3
          </CardDescription>
        </CardHeader>
        <CollapsibleContent>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="flex items-center gap-1">
                  <Database className="h-3 w-3" />
                  ghl_crm
                </Badge>
                <Badge variant="outline" className="flex items-center gap-1">
                  <Code2 className="h-3 w-3" />
                  ai_analysis
                </Badge>
                <Badge variant="outline" className="flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  form_input
                </Badge>
                <Badge variant="outline">imported</Badge>
                <Badge variant="outline">prefilled</Badge>
              </div>

              <Tabs defaultValue="structure" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="structure">Base Structure</TabsTrigger>
                  <TabsTrigger value="ghl">GHL Example</TabsTrigger>
                  <TabsTrigger value="ai">AI Example</TabsTrigger>
                  <TabsTrigger value="manual">Manual Example</TabsTrigger>
                </TabsList>
                
                <TabsContent value="structure" className="mt-4">
                  <div className="rounded-lg bg-slate-950 p-4 text-slate-50">
                    <pre className="text-xs overflow-x-auto">
                      <code>{JSON.stringify(standardStructure, null, 2)}</code>
                    </pre>
                  </div>
                  <div className="mt-3 text-sm text-muted-foreground">
                    <p className="font-medium mb-2">Field Definitions:</p>
                    <ul className="space-y-1">
                      <li><span className="font-mono text-xs bg-muted px-1 rounded">value</span> - The actual data value (string, array, object)</li>
                      <li><span className="font-mono text-xs bg-muted px-1 rounded">dataSource</span> - Origin of the data</li>
                      <li><span className="font-mono text-xs bg-muted px-1 rounded">confidence</span> - Reliability score (0-100)</li>
                      <li><span className="font-mono text-xs bg-muted px-1 rounded">summary</span> - Brief explanation of the value</li>
                      <li><span className="font-mono text-xs bg-muted px-1 rounded">metadata</span> - Additional context and tracking info</li>
                    </ul>
                  </div>
                </TabsContent>
                
                <TabsContent value="ghl" className="mt-4">
                  <div className="rounded-lg bg-slate-950 p-4 text-slate-50">
                    <pre className="text-xs overflow-x-auto">
                      <code>{JSON.stringify(examples.ghl_crm, null, 2)}</code>
                    </pre>
                  </div>
                  <div className="mt-3 text-sm text-muted-foreground">
                    <p className="font-medium">GoHighLevel CRM Sync</p>
                    <p>Data synced directly from GHL contact records with 100% confidence</p>
                  </div>
                </TabsContent>
                
                <TabsContent value="ai" className="mt-4">
                  <div className="rounded-lg bg-slate-950 p-4 text-slate-50">
                    <pre className="text-xs overflow-x-auto">
                      <code>{JSON.stringify(examples.ai_analysis, null, 2)}</code>
                    </pre>
                  </div>
                  <div className="mt-3 text-sm text-muted-foreground">
                    <p className="font-medium">AI Analysis</p>
                    <p>Generated from transcript analysis with source quotes and confidence scores</p>
                  </div>
                </TabsContent>
                
                <TabsContent value="manual" className="mt-4">
                  <div className="rounded-lg bg-slate-950 p-4 text-slate-50">
                    <pre className="text-xs overflow-x-auto">
                      <code>{JSON.stringify(examples.form_input, null, 2)}</code>
                    </pre>
                  </div>
                  <div className="mt-3 text-sm text-muted-foreground">
                    <p className="font-medium">Manual Form Input</p>
                    <p>User-entered data with 100% confidence and change tracking</p>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="border-t pt-4">
                <h4 className="text-sm font-medium mb-2">Implementation Notes:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• All fields in Steps 1-3 must follow this structure</li>
                  <li>• Store as JSON in text columns in <span className="font-mono text-xs bg-muted px-1 rounded">analysis_submissions</span> table</li>
                  <li>• Use <span className="font-mono text-xs bg-muted px-1 rounded">confidence</span> scores to filter/sort data</li>
                  <li>• Track all modifications in <span className="font-mono text-xs bg-muted px-1 rounded">lastModified</span> for audit trail</li>
                  <li>• Support mixed data sources in the same workflow</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}