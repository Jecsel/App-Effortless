import { useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  useEffect(() => {
    // Automatically redirect to Auth0 login page
    window.location.href = "/auth/login";
  }, []);

  // Show a loading state while redirecting
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Redirecting to Login</span>
          </CardTitle>
          <CardDescription>
            Please wait while we redirect you to the secure login page...
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <div className="text-sm text-muted-foreground">
            Secure authentication powered by Auth0
          </div>
        </CardContent>
      </Card>
    </div>
  );
}