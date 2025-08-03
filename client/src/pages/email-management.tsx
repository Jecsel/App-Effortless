import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Mail, Send, TestTube, FileText, User, AlertCircle, CheckCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest } from "@/lib/queryClient";

const testEmailSchema = z.object({
  to: z.string().email("Please enter a valid email address")
});

const customEmailSchema = z.object({
  to: z.string().email("Please enter a valid email address"),
  toName: z.string().optional(),
  subject: z.string().min(1, "Subject is required"),
  html: z.string().optional(),
  text: z.string().optional(),
  category: z.string().optional()
}).refine(data => data.html || data.text, {
  message: "Either HTML or text content is required",
  path: ["html"]
});

const templateEmailSchema = z.object({
  templateName: z.string().min(1, "Template is required"),
  to: z.string().email("Please enter a valid email address"),
  toName: z.string().optional(),
  variables: z.record(z.string())
});

type TestEmailForm = z.infer<typeof testEmailSchema>;
type CustomEmailForm = z.infer<typeof customEmailSchema>;
type TemplateEmailForm = z.infer<typeof templateEmailSchema>;

export default function EmailManagement() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'test' | 'custom' | 'template'>('test');
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});

  // Forms
  const testForm = useForm<TestEmailForm>({
    resolver: zodResolver(testEmailSchema),
    defaultValues: { to: "" }
  });

  const customForm = useForm<CustomEmailForm>({
    resolver: zodResolver(customEmailSchema),
    defaultValues: {
      to: "",
      toName: "",
      subject: "",
      html: "",
      text: "",
      category: ""
    }
  });

  const templateForm = useForm<TemplateEmailForm>({
    resolver: zodResolver(templateEmailSchema),
    defaultValues: {
      templateName: "",
      to: "",
      toName: "",
      variables: {}
    }
  });

  // Get available templates
  const { data: templatesData } = useQuery({
    queryKey: ['/api/email/templates'],
    refetchOnWindowFocus: false
  });

  // Mutations
  const testEmailMutation = useMutation({
    mutationFn: (data: TestEmailForm) => apiRequest('/api/email/test', { method: 'POST', data }),
    onSuccess: (response: any) => {
      if (response.success) {
        toast({
          title: "Success",
          description: "Test email sent successfully!"
        });
        testForm.reset();
      } else {
        toast({
          title: "Error",
          description: response.message || "Failed to send test email",
          variant: "destructive"
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send test email",
        variant: "destructive"
      });
    }
  });

  const customEmailMutation = useMutation({
    mutationFn: (data: CustomEmailForm) => apiRequest('/api/email/send', { method: 'POST', data }),
    onSuccess: (response: any) => {
      if (response.success) {
        toast({
          title: "Success",
          description: "Email sent successfully!"
        });
        customForm.reset();
      } else {
        toast({
          title: "Error",
          description: response.message || "Failed to send email",
          variant: "destructive"
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send email",
        variant: "destructive"
      });
    }
  });

  const templateEmailMutation = useMutation({
    mutationFn: (data: TemplateEmailForm) => apiRequest('/api/email/send-template', { method: 'POST', data }),
    onSuccess: (response: any) => {
      if (response.success) {
        toast({
          title: "Success",
          description: "Template email sent successfully!"
        });
        templateForm.reset();
        setTemplateVariables({});
      } else {
        toast({
          title: "Error",
          description: response.message || "Failed to send template email",
          variant: "destructive"
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send template email",
        variant: "destructive"
      });
    }
  });

  const handleTemplateChange = (templateName: string) => {
    const templates = (templatesData as any)?.templates || [];
    const template = templates.find((t: any) => t.name === templateName);
    if (template) {
      const newVariables: Record<string, string> = {};
      template.variables.forEach((variable: string) => {
        newVariables[variable] = "";
      });
      setTemplateVariables(newVariables);
      templateForm.setValue('variables', newVariables);
    }
  };

  const updateTemplateVariable = (key: string, value: string) => {
    const updated = { ...templateVariables, [key]: value };
    setTemplateVariables(updated);
    templateForm.setValue('variables', updated);
  };

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Mail className="h-8 w-8" />
          Email Management
        </h1>
        <p className="text-gray-600 mt-2">
          Test and manage email functionality using Mailtrap
        </p>
      </div>

      <Alert className="mb-6">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Email service is configured with Mailtrap for reliable email delivery. All emails will be sent through the Mailtrap API.
        </AlertDescription>
      </Alert>

      {/* Tab Navigation */}
      <div className="flex space-x-1 mb-6 border-b">
        {[
          { key: 'test', label: 'Test Email', icon: TestTube },
          { key: 'custom', label: 'Custom Email', icon: Send },
          { key: 'template', label: 'Template Email', icon: FileText }
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as any)}
            className={`px-4 py-2 flex items-center gap-2 rounded-t-lg transition-colors ${
              activeTab === key
                ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Test Email Tab */}
      {activeTab === 'test' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TestTube className="h-5 w-5" />
              Send Test Email
            </CardTitle>
            <CardDescription>
              Send a simple test email to verify the email service is working
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...testForm}>
              <form onSubmit={testForm.handleSubmit((data) => testEmailMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={testForm.control}
                  name="to"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Recipient Email</FormLabel>
                      <FormControl>
                        <Input placeholder="test@example.com" type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button 
                  type="submit" 
                  disabled={testEmailMutation.isPending}
                  className="w-full"
                >
                  {testEmailMutation.isPending ? "Sending..." : "Send Test Email"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Custom Email Tab */}
      {activeTab === 'custom' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Send Custom Email
            </CardTitle>
            <CardDescription>
              Send a custom email with your own content
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...customForm}>
              <form onSubmit={customForm.handleSubmit((data) => customEmailMutation.mutate(data))} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={customForm.control}
                    name="to"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recipient Email *</FormLabel>
                        <FormControl>
                          <Input placeholder="recipient@example.com" type="email" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={customForm.control}
                    name="toName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recipient Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={customForm.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject *</FormLabel>
                      <FormControl>
                        <Input placeholder="Email subject" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={customForm.control}
                  name="html"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>HTML Content</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="<p>Your HTML content here...</p>" 
                          className="min-h-32"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={customForm.control}
                  name="text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plain Text Content</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Your plain text content here..." 
                          className="min-h-24"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={customForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <FormControl>
                        <Input placeholder="transactional, marketing, etc." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button 
                  type="submit" 
                  disabled={customEmailMutation.isPending}
                  className="w-full"
                >
                  {customEmailMutation.isPending ? "Sending..." : "Send Custom Email"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Template Email Tab */}
      {activeTab === 'template' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Send Template Email
            </CardTitle>
            <CardDescription>
              Send an email using a predefined template
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...templateForm}>
              <form onSubmit={templateForm.handleSubmit((data) => templateEmailMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={templateForm.control}
                  name="templateName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Template *</FormLabel>
                      <Select onValueChange={(value) => {
                        field.onChange(value);
                        handleTemplateChange(value);
                      }}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a template" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {((templatesData as any)?.templates || []).map((template: any) => (
                            <SelectItem key={template.name} value={template.name}>
                              {template.description}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={templateForm.control}
                    name="to"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recipient Email *</FormLabel>
                        <FormControl>
                          <Input placeholder="recipient@example.com" type="email" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={templateForm.control}
                    name="toName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recipient Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Template Variables */}
                {Object.keys(templateVariables).length > 0 && (
                  <div className="space-y-4">
                    <Label className="text-base font-medium">Template Variables</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {Object.keys(templateVariables).map((variable) => (
                        <div key={variable}>
                          <Label htmlFor={variable}>{variable}</Label>
                          <Input
                            id={variable}
                            placeholder={`Enter ${variable}`}
                            value={templateVariables[variable]}
                            onChange={(e) => updateTemplateVariable(variable, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Button 
                  type="submit" 
                  disabled={templateEmailMutation.isPending}
                  className="w-full"
                >
                  {templateEmailMutation.isPending ? "Sending..." : "Send Template Email"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* Available Templates Info */}
      {((templatesData as any)?.templates) && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              Available Email Templates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {((templatesData as any)?.templates || []).map((template: any) => (
                <div key={template.name} className="p-4 border rounded-lg">
                  <h4 className="font-medium">{template.description}</h4>
                  <p className="text-sm text-gray-600 mt-1">Template: {template.name}</p>
                  <p className="text-sm text-gray-600">
                    Variables: {template.variables.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}