import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { 
  Save, 
  History, 
  RotateCcw, 
  Edit, 
  Eye, 
  EyeOff,
  Info,
  Code,
  Plus,
  Trash2,
  Settings
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

interface AnalysisPrompt {
  id: number;
  promptKey: string;
  category: string;
  fieldName: string | null;
  description: string | null;
  subtitle: string | null;
  promptQuestion: string | null;
  promptTemplate: string;
  variables: any;
  examples: string | null;
  isActive: boolean;
  version: number;
  fieldOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

interface PromptHistory {
  id: number;
  promptId: number;
  version: number;
  promptTemplate: string;
  variables: any;
  examples: string | null;
  changeReason: string | null;
  createdAt: string;
}

const promptCategories = [
  { id: 'general', label: 'General Analysis', description: 'Base prompts for analysis setup' },
  { id: 'step1', label: 'Step 1 - Personal Profile', description: 'Personal information and communication preferences' },
  { id: 'step2', label: 'Step 2 - Business', description: 'Business overview and goals' },
  { id: 'step3', label: 'Step 3 - Operations', description: 'Operational insights and challenges' },
  { id: 'step4', label: 'Core Role Objectives', description: 'Role-specific objectives and targets' },
  { id: 'step5', label: 'Key Tasks', description: 'Task categories and outcomes' }
];

export function AnalysisPrompts() {
  const { toast } = useToast();
  const [activeCategory, setActiveCategory] = useState('general');
  const [editingPrompt, setEditingPrompt] = useState<AnalysisPrompt | null>(null);
  const [showHistory, setShowHistory] = useState<number | null>(null);
  const [editedTemplate, setEditedTemplate] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [editedSubtitle, setEditedSubtitle] = useState('');
  const [editedPromptQuestion, setEditedPromptQuestion] = useState('');
  const [editedExamples, setEditedExamples] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [useHardcoded, setUseHardcoded] = useState<boolean>(false);
  const [deletePrompt, setDeletePrompt] = useState<AnalysisPrompt | null>(null);

  // Fetch prompt mode configuration
  const { data: promptModeConfig } = useQuery({
    queryKey: ['/api/config/prompt-mode'],
    enabled: true
  });
  
  // Update useHardcoded when data changes
  useEffect(() => {
    if (promptModeConfig) {
      setUseHardcoded(promptModeConfig.useHardcoded);
    }
  }, [promptModeConfig]);

  // Update prompt mode mutation
  const updatePromptModeMutation = useMutation({
    mutationFn: async (newValue: boolean) => {
      return apiRequest('/api/config/prompt-mode', {
        method: 'PUT',
        data: { useHardcoded: newValue }
      });
    },
    onSuccess: (data) => {
      toast({ 
        title: 'Success', 
        description: `Switched to ${data.useHardcoded ? 'hardcoded' : 'database'} prompts` 
      });
      queryClient.invalidateQueries({ queryKey: ['/api/config/prompt-mode'] });
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: 'Failed to update prompt mode', 
        variant: 'destructive' 
      });
      console.error('Prompt mode update error:', error);
      // Revert the toggle on error
      setUseHardcoded(!useHardcoded);
    }
  });

  // Fetch all prompts
  const { data: prompts = [], isLoading } = useQuery<AnalysisPrompt[]>({
    queryKey: ['/api/analysis-prompts'],
    enabled: true,
    staleTime: 0, // Force fresh fetch
    refetchOnMount: 'always'
  });

  // Fetch prompt history
  const { data: history = [], isLoading: historyLoading } = useQuery<PromptHistory[]>({
    queryKey: ['/api/analysis-prompts/history', showHistory],
    enabled: !!showHistory
  });

  // Update prompt mutation
  const updatePromptMutation = useMutation({
    mutationFn: async (data: { id: number; updates: Partial<AnalysisPrompt>; changeReason?: string }) => {
      return apiRequest('/api/analysis-prompts/' + data.id, {
        method: 'PUT',
        data: data.updates
      });
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Prompt updated successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/analysis-prompts'] });
      setEditingPrompt(null);
      setEditedSubtitle('');
      setEditedPromptQuestion('');
      setChangeReason('');
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: 'Failed to update prompt', 
        variant: 'destructive' 
      });
      console.error('Update error:', error);
    }
  });

  // Revert prompt mutation
  const revertPromptMutation = useMutation({
    mutationFn: async (data: { promptId: number; versionId: number }) => {
      return apiRequest(`/api/analysis-prompts/${data.promptId}/revert/${data.versionId}`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Prompt reverted successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/analysis-prompts'] });
      setShowHistory(null);
    }
  });

  // Delete prompt mutation
  const deletePromptMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/analysis-prompts/${id}`, {
        method: 'DELETE'
      });
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Prompt deleted successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/analysis-prompts'] });
      setDeletePrompt(null);
    },
    onError: (error) => {
      toast({ 
        title: 'Error', 
        description: 'Failed to delete prompt', 
        variant: 'destructive' 
      });
      console.error('Delete error:', error);
    }
  });

  // Filter prompts by category
  const categoryPrompts = (prompts?.filter((p: AnalysisPrompt) => p.category === activeCategory) || [])
    .sort((a, b) => {
      // Sort by fieldOrder first if available, then by promptKey
      if (a.fieldOrder !== null && b.fieldOrder !== null) {
        return a.fieldOrder - b.fieldOrder;
      }
      if (a.fieldOrder !== null) return -1;
      if (b.fieldOrder !== null) return 1;
      return a.promptKey.localeCompare(b.promptKey);
    });

  const handleEdit = (prompt: AnalysisPrompt) => {
    setEditingPrompt(prompt);
    setEditedTemplate(prompt.promptTemplate);
    setEditedDescription(prompt.description || '');
    setEditedSubtitle(prompt.subtitle || '');
    setEditedPromptQuestion(prompt.promptQuestion || '');
    setEditedExamples(prompt.examples || '');
  };

  const handleSave = () => {
    if (!editingPrompt) return;
    
    updatePromptMutation.mutate({
      id: editingPrompt.id,
      updates: {
        promptTemplate: editedTemplate,
        description: editedDescription,
        subtitle: editedSubtitle,
        promptQuestion: editedPromptQuestion,
        examples: editedExamples
      },
      changeReason
    });
  };

  const handleRevert = (versionId: number) => {
    if (!showHistory) return;
    
    revertPromptMutation.mutate({
      promptId: showHistory,
      versionId
    });
  };

  // Handle prompt mode toggle
  const handlePromptModeToggle = (checked: boolean) => {
    setUseHardcoded(checked);
    updatePromptModeMutation.mutate(checked);
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl" data-testid="page-analysis-prompts">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Analysis Prompt Configuration</h1>
        <p className="text-muted-foreground">
          Configure AI prompts for each field in the interactive analysis workflow. 
          Changes are versioned and can be reverted at any time.
        </p>
      </div>

      {/* Prompt Mode Toggle */}
      <Card className="mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Prompt Source Mode
              </CardTitle>
              <CardDescription>
                Choose between database-configured prompts (editable) or hardcoded prompts (stable)
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">
                {useHardcoded ? 'Hardcoded Prompts' : 'Database Prompts'}
              </span>
              <Switch
                checked={useHardcoded}
                onCheckedChange={handlePromptModeToggle}
                disabled={updatePromptModeMutation.isPending}
                data-testid="toggle-prompt-mode"
              />
            </div>
          </div>
        </CardHeader>
        {useHardcoded && (
          <CardContent className="pt-0">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Using hardcoded prompts. Editing is disabled as prompts are built into the code.
                Toggle off to use database prompts which can be edited below.
              </AlertDescription>
            </Alert>
          </CardContent>
        )}
      </Card>

      <Tabs value={activeCategory} onValueChange={setActiveCategory} className="space-y-4">
        <TabsList className="grid grid-cols-3 lg:grid-cols-6 w-full">
          {promptCategories.map(cat => (
            <TabsTrigger key={cat.id} value={cat.id} className="text-xs">
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {promptCategories.map(category => (
          <TabsContent key={category.id} value={category.id} className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{category.label}</CardTitle>
                <CardDescription>{category.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  <Accordion type="single" collapsible className="w-full">
                    {categoryPrompts.length === 0 ? (
                      <Alert>
                        <Info className="h-4 w-4" />
                        <AlertDescription>
                          No prompts configured for this category yet.
                        </AlertDescription>
                      </Alert>
                    ) : (
                      categoryPrompts.map((prompt: AnalysisPrompt) => (
                        <AccordionItem key={prompt.id} value={prompt.promptKey}>
                          <AccordionTrigger className="hover:no-underline">
                            <div className="flex items-center justify-between w-full pr-4">
                              <div className="flex flex-col items-start gap-1">
                                <div className="flex items-center gap-2">
                                  {prompt.fieldOrder && (
                                    <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-bold bg-primary/10 text-primary rounded-full">
                                      {prompt.fieldOrder}
                                    </span>
                                  )}
                                  <span className="font-medium">{prompt.fieldName || prompt.promptKey}</span>
                                  <Badge variant="outline" className="text-xs">
                                    v{prompt.version}
                                  </Badge>
                                </div>
                                {prompt.subtitle && (
                                  <span className="text-xs text-muted-foreground">
                                    {prompt.subtitle}
                                  </span>
                                )}
                              </div>
                              {prompt.description && (
                                <span className="text-xs text-muted-foreground max-w-[300px] truncate">
                                  {prompt.description}
                                </span>
                              )}
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-4">
                            {editingPrompt?.id === prompt.id ? (
                              <div className="space-y-4">
                                <div>
                                  <Label htmlFor={`desc-${prompt.id}`}>Description</Label>
                                  <Input
                                    id={`desc-${prompt.id}`}
                                    value={editedDescription}
                                    onChange={(e) => setEditedDescription(e.target.value)}
                                    placeholder="Brief description of this prompt"
                                    className="mt-1"
                                    data-testid={`input-description-${prompt.id}`}
                                  />
                                </div>
                                
                                <div>
                                  <Label htmlFor={`subtitle-${prompt.id}`}>Subtitle</Label>
                                  <Input
                                    id={`subtitle-${prompt.id}`}
                                    value={editedSubtitle}
                                    onChange={(e) => setEditedSubtitle(e.target.value)}
                                    placeholder="Short subtitle displayed below field name"
                                    className="mt-1"
                                    data-testid={`input-subtitle-${prompt.id}`}
                                  />
                                </div>
                                
                                <div>
                                  <Label htmlFor={`question-${prompt.id}`}>Prompt Question</Label>
                                  <Input
                                    id={`question-${prompt.id}`}
                                    value={editedPromptQuestion}
                                    onChange={(e) => setEditedPromptQuestion(e.target.value)}
                                    placeholder="The question displayed to users (e.g., 'What are your main hobbies?')"
                                    className="mt-1"
                                    data-testid={`input-question-${prompt.id}`}
                                  />
                                </div>
                                
                                <div>
                                  <Label htmlFor={`template-${prompt.id}`}>Prompt Template</Label>
                                  <Textarea
                                    id={`template-${prompt.id}`}
                                    value={editedTemplate}
                                    onChange={(e) => setEditedTemplate(e.target.value)}
                                    className="mt-1 font-mono text-sm min-h-[200px]"
                                    data-testid={`textarea-template-${prompt.id}`}
                                  />
                                  {prompt.variables && Object.keys(prompt.variables).length > 0 && (
                                    <div className="mt-2 p-2 bg-muted rounded">
                                      <p className="text-xs font-medium mb-1">Available Variables:</p>
                                      <div className="flex flex-wrap gap-1">
                                        {Object.keys(prompt.variables).map(v => (
                                          <Badge key={v} variant="secondary" className="text-xs">
                                            {`{{${v}}}`}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                                
                                <div>
                                  <Label htmlFor={`examples-${prompt.id}`}>Examples (Optional)</Label>
                                  <Textarea
                                    id={`examples-${prompt.id}`}
                                    value={editedExamples}
                                    onChange={(e) => setEditedExamples(e.target.value)}
                                    placeholder="Example outputs or usage notes"
                                    className="mt-1 min-h-[100px]"
                                    data-testid={`textarea-examples-${prompt.id}`}
                                  />
                                </div>
                                
                                <div>
                                  <Label htmlFor={`reason-${prompt.id}`}>Change Reason (Optional)</Label>
                                  <Input
                                    id={`reason-${prompt.id}`}
                                    value={changeReason}
                                    onChange={(e) => setChangeReason(e.target.value)}
                                    placeholder="Why are you making this change?"
                                    className="mt-1"
                                    data-testid={`input-reason-${prompt.id}`}
                                  />
                                </div>
                                
                                <div className="flex gap-2">
                                  <Button 
                                    onClick={handleSave} 
                                    size="sm"
                                    data-testid={`button-save-${prompt.id}`}
                                  >
                                    <Save className="h-4 w-4 mr-1" />
                                    Save Changes
                                  </Button>
                                  <Button 
                                    onClick={() => {
                                      setEditingPrompt(null);
                                      setEditedSubtitle('');
                                      setEditedPromptQuestion('');
                                    }} 
                                    variant="outline" 
                                    size="sm"
                                    data-testid={`button-cancel-${prompt.id}`}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-4">
                                {prompt.description && (
                                  <div>
                                    <p className="text-sm font-medium mb-1">Description</p>
                                    <p className="text-sm text-muted-foreground">{prompt.description}</p>
                                  </div>
                                )}
                                
                                <div>
                                  <p className="text-sm font-medium mb-1">Prompt Template</p>
                                  <pre className="p-3 bg-muted rounded text-xs overflow-x-auto whitespace-pre-wrap">
                                    {prompt.promptTemplate}
                                  </pre>
                                </div>
                                
                                {prompt.examples && (
                                  <div>
                                    <p className="text-sm font-medium mb-1">Examples</p>
                                    <pre className="p-3 bg-muted rounded text-xs overflow-x-auto">
                                      {prompt.examples}
                                    </pre>
                                  </div>
                                )}
                                
                                <div className="flex gap-2">
                                  <Button 
                                    onClick={() => handleEdit(prompt)} 
                                    size="sm"
                                    disabled={useHardcoded}
                                    title={useHardcoded ? "Switch to database prompts to enable editing" : "Edit prompt"}
                                    data-testid={`button-edit-${prompt.id}`}
                                  >
                                    <Edit className="h-4 w-4 mr-1" />
                                    Edit
                                  </Button>
                                  <Button 
                                    onClick={() => setShowHistory(prompt.id)} 
                                    variant="outline" 
                                    size="sm"
                                    data-testid={`button-history-${prompt.id}`}
                                  >
                                    <History className="h-4 w-4 mr-1" />
                                    View History
                                  </Button>
                                  <Button 
                                    onClick={() => setDeletePrompt(prompt)} 
                                    variant="destructive" 
                                    size="sm"
                                    disabled={useHardcoded}
                                    title={useHardcoded ? "Switch to database prompts to enable deletion" : "Delete prompt"}
                                    data-testid={`button-delete-${prompt.id}`}
                                  >
                                    <Trash2 className="h-4 w-4 mr-1" />
                                    Delete
                                  </Button>
                                </div>
                              </div>
                            )}
                          </AccordionContent>
                        </AccordionItem>
                      ))
                    )}
                  </Accordion>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      {/* History Dialog */}
      <Dialog open={!!showHistory} onOpenChange={() => setShowHistory(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prompt Version History</DialogTitle>
            <DialogDescription>
              View and revert to previous versions of this prompt
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {historyLoading ? (
              <p>Loading history...</p>
            ) : (
              history?.map((version: PromptHistory) => (
                <Card key={version.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge>Version {version.version}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(version.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleRevert(version.id)}
                        data-testid={`button-revert-${version.id}`}
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />
                        Revert
                      </Button>
                    </div>
                    {version.changeReason && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Reason: {version.changeReason}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <pre className="p-3 bg-muted rounded text-xs overflow-x-auto">
                      {version.promptTemplate}
                    </pre>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletePrompt} onOpenChange={() => setDeletePrompt(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Prompt</DialogTitle>
            <DialogDescription className="space-y-2">
              <span className="block">Are you sure you want to delete this prompt?</span>
              {deletePrompt && (
                <>
                  <span className="block font-semibold mt-2">{deletePrompt.fieldName}</span>
                  <span className="block text-sm text-muted-foreground">Key: {deletePrompt.promptKey}</span>
                </>
              )}
              <span className="block text-sm text-destructive mt-2">
                This action cannot be undone. The prompt will be marked as inactive and won't be used in analysis.
              </span>
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 justify-end mt-4">
            <Button 
              variant="outline" 
              onClick={() => setDeletePrompt(null)}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => {
                if (deletePrompt) {
                  deletePromptMutation.mutate(deletePrompt.id);
                }
              }}
              data-testid="button-confirm-delete"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete Prompt
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}