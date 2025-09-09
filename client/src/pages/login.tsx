import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LogIn } from "lucide-react";

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);

  const handleAuth0Login = () => {
    setIsLoading(true);
    // Redirect to Auth0 login endpoint
    window.location.href = "/auth/login";
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center space-x-2">
            <LogIn className="h-6 w-6" />
            <span>Sign In</span>
          </CardTitle>
          <CardDescription>
            Sign in to access your analytics dashboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={handleAuth0Login}
            className="w-full"
            disabled={isLoading}
            size="lg"
          >
            {isLoading ? 'Redirecting...' : 'Sign in with Auth0'}
          </Button>
          
          <div className="mt-4 text-center text-sm text-muted-foreground">
            Secure authentication powered by Auth0
          </div>
        </CardContent>
      </Card>
    </div>
  );
}