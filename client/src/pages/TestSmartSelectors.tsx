import { useState } from 'react';
import { SmartSoftwareToolSelector } from '@/components/ui/smart-software-tool-selector';
import { SmartClientTypeSelector } from '@/components/ui/smart-client-type-selector';
import { SmartValueSelector } from '@/components/ui/smart-value-selector';
import { SmartChallengeSelector } from '@/components/ui/smart-challenge-selector';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function TestSmartSelectors() {
  const [softwareTools, setSoftwareTools] = useState<string[]>([]);
  const [clientTypes, setClientTypes] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>([]);
  const [challenges, setChallenges] = useState<string[]>([]);

  return (
    <div className="container mx-auto p-8 space-y-6">
      <h1 className="text-3xl font-bold mb-6">Test Smart Selectors - Custom Input Functionality</h1>
      
      <Card>
        <CardHeader>
          <CardTitle>Field 17: Software Tools (Testing "Other - Custom Tool" option)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SmartSoftwareToolSelector
            value={softwareTools}
            onChange={setSoftwareTools}
            placeholder="Select software tools..."
            industries={['Construction']}
          />
          <div className="text-sm text-muted-foreground">
            <strong>Selected values:</strong> {JSON.stringify(softwareTools, null, 2)}
          </div>
          <div className="text-sm text-blue-600">
            ✅ When you select "Other - Custom Tool", a custom input field should appear below
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Field 15: Primary Client Types</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SmartClientTypeSelector
            value={clientTypes}
            onChange={setClientTypes}
            placeholder="Select client types..."
            industries={['Construction']}
          />
          <div className="text-sm text-muted-foreground">
            <strong>Selected values:</strong> {JSON.stringify(clientTypes, null, 2)}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Field 16: Company Values</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SmartValueSelector
            value={values}
            onChange={setValues}
            placeholder="Select company values..."
          />
          <div className="text-sm text-muted-foreground">
            <strong>Selected values:</strong> {JSON.stringify(values, null, 2)}
          </div>
          <div className="text-sm text-blue-600">
            ✅ When you select "Other", a custom input field should appear below
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Field 18: Business Challenges</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SmartChallengeSelector
            value={challenges}
            onChange={setChallenges}
            placeholder="Select business challenges..."
            industries={['Construction']}
          />
          <div className="text-sm text-muted-foreground">
            <strong>Selected values:</strong> {JSON.stringify(challenges, null, 2)}
          </div>
          <div className="text-sm text-blue-600">
            ✅ When you select "Other", a custom input field should appear below
          </div>
        </CardContent>
      </Card>
    </div>
  );
}