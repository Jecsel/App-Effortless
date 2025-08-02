import { Link } from "wouter";
import { AlertCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function UnauthorizedPage() {
  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <Card className="border-amber-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-800">
            <AlertCircle className="h-5 w-5" />
            Access Restricted
          </CardTitle>
          <CardDescription>
            You don't have permission to access this feature
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
            <p className="text-sm text-amber-800">
              This feature is restricted to authorized administrators. Your current role doesn't have access to this functionality.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/">
              <Button>Return to Dashboard</Button>
            </Link>
            <Link href="/meetings">
              <Button variant="outline">Go to Meetings</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}