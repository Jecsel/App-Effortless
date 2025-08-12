import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { FieldVersionHistory } from '@/components/ui/field-version-control';
import { History, Bot, User, Clock, Zap, RotateCcw } from 'lucide-react';

// Demo component to show how field-level version control works
export default function FieldVersionDemo() {
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: "John Smith",
    email: "john@example.com", 
    passions: "Technology, entrepreneurship, helping small businesses grow through innovative solutions",
    personality: "Analytical problem-solver with strong communication skills and natural leadership tendencies",
    industryType: "Business Consulting & Professional Services",
    businessDescription: "Strategic business consulting firm specializing in operational efficiency and growth acceleration for small to medium enterprises"
  });

  // Mock version history data to demonstrate the UI
  const mockVersionHistory = {
    'personalProfile.passions': [
      {
        id: 1,
        versionNumber: 3,
        globalVersionNumber: 8,
        fieldValue: "Technology, entrepreneurship, helping small businesses grow through innovative solutions",
        previousValue: "Technology and business",
        changeType: 'ai-generated' as const,
        changeSource: 'ai-analysis' as const,
        changeDescription: "AI enhanced passions analysis from transcript",
        aiConfidence: 0.85,
        aiSourceQuotes: [
          {
            quote: "I'm really passionate about helping small businesses leverage technology to grow",
            speaker: "John Smith",
            relevance: 0.9
          },
          {
            quote: "What I love about entrepreneurship is solving real problems with innovative solutions", 
            speaker: "John Smith",
            relevance: 0.8
          }
        ],
        qualityScore: 0.88,
        evidenceStrength: 0.92,
        createdAt: new Date(Date.now() - 1800000).toISOString(), // 30 minutes ago
        isActive: true,
        userFeedback: null
      },
      {
        id: 2,
        versionNumber: 2,
        globalVersionNumber: 5,
        fieldValue: "Technology and business",
        previousValue: "Technology",
        changeType: 'user-edited' as const,
        changeSource: 'user-input' as const,
        changeDescription: "User expanded passions manually",
        createdAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        isActive: false,
        userFeedback: 'modified'
      },
      {
        id: 3,
        versionNumber: 1,
        globalVersionNumber: 1,
        fieldValue: "Technology",
        previousValue: null,
        changeType: 'initial' as const,
        changeSource: 'user-input' as const,
        changeDescription: "Initial form entry",
        createdAt: new Date(Date.now() - 7200000).toISOString(), // 2 hours ago
        isActive: false,
        userFeedback: null
      }
    ]
  };

  const handleFieldFocus = (fieldPath: string) => {
    setSelectedField(fieldPath);
  };

  const handleFieldChange = (fieldPath: string, value: string) => {
    const keys = fieldPath.split('.');
    if (keys.length === 1) {
      setFormData(prev => ({ ...prev, [keys[0]]: value }));
    }
  };

  const getChangeIcon = (changeSource: string) => {
    switch (changeSource) {
      case 'ai-analysis': return <Bot className="h-4 w-4 text-blue-500" />;
      case 'user-input': return <User className="h-4 w-4 text-green-500" />;
      case 'auto-save': return <Clock className="h-4 w-4 text-orange-500" />;
      case 'rollback': return <RotateCcw className="h-4 w-4 text-purple-500" />;
      default: return <Zap className="h-4 w-4 text-gray-500" />;
    }
  };

  const renderFieldWithVersionControl = (
    fieldPath: string,
    fieldName: string,
    value: string,
    component: 'input' | 'textarea' = 'input'
  ) => {
    const history = mockVersionHistory[fieldPath as keyof typeof mockVersionHistory];
    const hasHistory = history && history.length > 0;
    const currentVersion = hasHistory ? history[0] : null;
    
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">{fieldName}</label>
          {hasHistory && (
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                v{currentVersion?.versionNumber} 
              </Badge>
              {currentVersion?.aiConfidence && (
                <Badge variant="secondary" className="text-xs">
                  {Math.round(currentVersion.aiConfidence * 100)}% AI confidence
                </Badge>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedField(selectedField === fieldPath ? null : fieldPath)}
                className="h-6 w-6 p-0"
              >
                <History className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>

        <div className="relative">
          {component === 'input' ? (
            <Input
              value={value}
              onChange={(e) => handleFieldChange(fieldPath, e.target.value)}
              onFocus={() => handleFieldFocus(fieldPath)}
              className={currentVersion?.changeSource === 'ai-analysis' ? 'border-blue-200 bg-blue-50' : ''}
            />
          ) : (
            <Textarea
              value={value}
              onChange={(e) => handleFieldChange(fieldPath, e.target.value)}
              onFocus={() => handleFieldFocus(fieldPath)}
              rows={3}
              className={currentVersion?.changeSource === 'ai-analysis' ? 'border-blue-200 bg-blue-50' : ''}
            />
          )}
          
          {currentVersion?.changeSource === 'ai-analysis' && (
            <div className="absolute -top-2 -right-2">
              <Bot className="h-4 w-4 text-blue-500 bg-white rounded-full p-0.5 border" />
            </div>
          )}
        </div>

        {currentVersion?.changeSource === 'ai-analysis' && currentVersion.aiSourceQuotes && (
          <div className="text-xs text-muted-foreground bg-blue-50 p-2 rounded">
            <div className="font-medium mb-1">AI Evidence:</div>
            {currentVersion.aiSourceQuotes.slice(0, 1).map((quote, idx) => (
              <div key={idx} className="italic">
                "{quote.quote}" - {quote.speaker}
              </div>
            ))}
            {currentVersion.aiSourceQuotes.length > 1 && (
              <div className="mt-1">
                +{currentVersion.aiSourceQuotes.length - 1} more quotes...
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Field-Level Version Control Demo</h1>
        <p className="text-muted-foreground">
          This shows how individual form fields track their complete change history with AI attribution and evidence.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form with Version-Controlled Fields */}
        <Card>
          <CardHeader>
            <CardTitle>Smart Form with Field History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {renderFieldWithVersionControl(
              'personalProfile.fullName',
              'Full Name', 
              formData.fullName
            )}
            
            {renderFieldWithVersionControl(
              'personalProfile.email',
              'Email',
              formData.email  
            )}

            {renderFieldWithVersionControl(
              'personalProfile.passions',
              'Passions & Interests',
              formData.passions,
              'textarea'
            )}

            {renderFieldWithVersionControl(
              'personalProfile.personality',
              'Personality Profile', 
              formData.personality,
              'textarea'
            )}

            <Separator />

            {renderFieldWithVersionControl(
              'businessCore.industryType',
              'Industry Type',
              formData.industryType
            )}

            {renderFieldWithVersionControl(
              'businessCore.businessDescription',
              'Business Description',
              formData.businessDescription,
              'textarea'
            )}

            <div className="flex gap-2 pt-4">
              <Button>Save Changes</Button>
              <Button variant="outline">Auto-Save Enabled</Button>
            </div>
          </CardContent>
        </Card>

        {/* Version History Panel */}
        <div className="space-y-4">
          {selectedField ? (
            <FieldVersionHistory
              shareToken="demo-token"
              fieldPath={selectedField}
              fieldName={selectedField.split('.').pop()?.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()) || 'Field'}
              currentValue={formData[selectedField.split('.').pop() as keyof typeof formData]}
              onRollback={(version) => {
                console.log('Rolling back to version:', version);
                // Demo: would actually rollback the field
              }}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Field Version History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Click the history icon next to any field to see its complete version history.</p>
                </div>
                
                <div className="mt-6 space-y-3">
                  <h4 className="font-medium">Recent Changes Across All Fields:</h4>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 p-2 bg-muted rounded text-sm">
                      <Bot className="h-4 w-4 text-blue-500" />
                      <span>Passions enhanced by AI analysis</span>
                      <Badge variant="secondary" className="text-xs ml-auto">85% confidence</Badge>
                    </div>
                    <div className="flex items-center gap-3 p-2 bg-muted rounded text-sm">
                      <User className="h-4 w-4 text-green-500" />
                      <span>Business description manually updated</span>
                      <Badge variant="outline" className="text-xs ml-auto">2 hours ago</Badge>
                    </div>
                    <div className="flex items-center gap-3 p-2 bg-muted rounded text-sm">
                      <Clock className="h-4 w-4 text-orange-500" />
                      <span>Full name auto-saved</span>
                      <Badge variant="outline" className="text-xs ml-auto">3 hours ago</Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Legend */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Change Types</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Bot className="h-4 w-4 text-blue-500" />
                <span>AI Analysis - Blue background, evidence quotes</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <User className="h-4 w-4 text-green-500" />
                <span>User Edit - Manual form input</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4 text-orange-500" />
                <span>Auto-Save - Automatic preservation</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <RotateCcw className="h-4 w-4 text-purple-500" />
                <span>Rollback - Restored previous version</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}