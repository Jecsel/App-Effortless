import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X, ExternalLink, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface SetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SetupModal({ isOpen, onClose }: SetupModalProps) {
  const [credentials, setCredentials] = useState({
    accountId: "",
    clientId: "",
    clientSecret: "",
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const saveCredentialsMutation = useMutation({
    mutationFn: async (data: typeof credentials) => {
      return await apiRequest('/api/zoom/credentials', {
        method: 'POST',
        data: {
          ...data,
          userId: 1, // Using hardcoded user ID for demo
        }
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Zoom credentials saved and verified successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/zoom/credentials/1'] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to save credentials",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please fill in all credential fields",
      });
      return;
    }
    saveCredentialsMutation.mutate(credentials);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Zoom API Setup Guide</DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Step 1 */}
          <div className="flex space-x-4">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">1</span>
              </div>
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-medium text-gray-900 mb-2">Create a Zoom App</h4>
              <p className="text-sm text-gray-600 mb-3">Visit the Zoom Marketplace and create a new Server-to-Server OAuth app.</p>
              <div className="bg-gray-50 rounded p-3">
                <a 
                  href="https://marketplace.zoom.us/develop/create" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline inline-flex items-center"
                >
                  https://marketplace.zoom.us/develop/create
                  <ExternalLink className="h-3 w-3 ml-1" />
                </a>
              </div>
            </div>
          </div>
          
          {/* Step 2 */}
          <div className="flex space-x-4">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">2</span>
              </div>
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-medium text-gray-900 mb-2">Configure App Credentials</h4>
              <p className="text-sm text-gray-600 mb-3">Copy your Account ID, Client ID, and Client Secret from the app credentials section.</p>
              <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3">
                <div>
                  <Label htmlFor="accountId" className="text-xs font-medium text-gray-700">Account ID</Label>
                  <Input 
                    id="accountId"
                    type="password" 
                    placeholder="Enter your Zoom Account ID"
                    value={credentials.accountId}
                    onChange={(e) => setCredentials(prev => ({ ...prev, accountId: e.target.value }))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="clientId" className="text-xs font-medium text-gray-700">Client ID</Label>
                  <Input 
                    id="clientId"
                    type="password" 
                    placeholder="Enter your Zoom Client ID"
                    value={credentials.clientId}
                    onChange={(e) => setCredentials(prev => ({ ...prev, clientId: e.target.value }))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="clientSecret" className="text-xs font-medium text-gray-700">Client Secret</Label>
                  <Input 
                    id="clientSecret"
                    type="password" 
                    placeholder="Enter your Zoom Client Secret"
                    value={credentials.clientSecret}
                    onChange={(e) => setCredentials(prev => ({ ...prev, clientSecret: e.target.value }))}
                    className="mt-1"
                  />
                </div>
              </form>
            </div>
          </div>
          
          {/* Step 3 */}
          <div className="flex space-x-4">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">3</span>
              </div>
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-medium text-gray-900 mb-2">Enable Required Scopes</h4>
              <p className="text-sm text-gray-600 mb-3">Add these scopes in your Zoom app settings:</p>
              <ul className="text-sm text-gray-600 space-y-1">
                <li className="flex items-center">
                  <CheckCircle className="text-success h-4 w-4 mr-2" />
                  meeting:read:admin
                </li>
                <li className="flex items-center">
                  <CheckCircle className="text-success h-4 w-4 mr-2" />
                  recording:read:admin
                </li>
                <li className="flex items-center">
                  <CheckCircle className="text-success h-4 w-4 mr-2" />
                  user:read:admin
                </li>
              </ul>
            </div>
          </div>
        </div>
        
        <div className="flex justify-end space-x-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button 
            onClick={handleSubmit}
            disabled={saveCredentialsMutation.isPending}
          >
            {saveCredentialsMutation.isPending ? "Testing..." : "Test Connection"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
