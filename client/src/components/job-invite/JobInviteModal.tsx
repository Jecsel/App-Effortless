import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Loader2, 
  Plus, 
  Edit, 
  Trash2, 
  Save, 
  X, 
  Bot, 
  Building, 
  Briefcase,
  Clock,
  MapPin,
  Target
} from 'lucide-react';
import type { JobInvite } from '@shared/schema';

interface JobInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareToken: string;
  workflowData: any;
}

interface JobInviteData {
  companySummary: string;
  companyDescription: string;
  companySize: string;
  companyChallenges: string[];
  jobTitle: string;
  candidateFacingDescription: string;
  responsibilities: string[];
  requirements: string[];
  roleScope: string;
  workingHours: string;
  timezone: string;
  additionalExpectations: string[];
  customizations?: {
    companyOverview?: {
      addedItems?: string[];
      updatedItems?: { originalIndex: number; newText: string }[];
      deletedItems?: number[];
    };
    jobDescription?: {
      addedItems?: string[];
      updatedItems?: { originalIndex: number; newText: string }[];
      deletedItems?: number[];
    };
  };
}

export function JobInviteModal({ isOpen, onClose, shareToken, workflowData }: JobInviteModalProps) {
  const [jobInviteData, setJobInviteData] = useState<JobInviteData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [editingItem, setEditingItem] = useState<{
    section: string;
    index: number;
    value: string;
  } | null>(null);
  const [newItemSection, setNewItemSection] = useState<string | null>(null);
  const [newItemValue, setNewItemValue] = useState('');
  const { toast } = useToast();

  // Load existing job invite when modal opens
  useEffect(() => {
    if (isOpen && shareToken) {
      loadExistingJobInvite();
    }
  }, [isOpen, shareToken]);

  const loadExistingJobInvite = async () => {
    try {
      setIsLoading(true);
      const response = await apiRequest(`/api/job-invites/${shareToken}`);
      if (response.jobInvite) {
        setJobInviteData(response.jobInvite);
      }
    } catch (error) {
      // Job invite doesn't exist yet, which is fine
      console.log('No existing job invite found');
    } finally {
      setIsLoading(false);
    }
  };

  const generateJobInvite = async () => {
    try {
      setIsGenerating(true);
      console.log('🚀 Starting job invite generation');
      console.log('📋 shareToken:', shareToken);
      console.log('📋 workflowData keys:', Object.keys(workflowData || {}));
      console.log('📋 workflowData:', workflowData);
      
      const response = await apiRequest(`/api/job-invites/${shareToken}/generate`, {
        method: 'POST',
        data: { workflowData },
      });
      
      console.log('✅ Job invite generation successful:', response);
      setJobInviteData(response.jobInvite);
      toast({
        title: 'Job Invite Generated',
        description: 'AI has successfully created your job invite based on the workflow analysis.',
      });
    } catch (error) {
      console.error('❌ Job invite generation failed:', error);
      console.error('❌ Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        response: (error as any)?.response?.data || 'No response data'
      });
      
      toast({
        title: 'Generation Failed',
        description: `Failed to generate job invite: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const saveJobInvite = async () => {
    if (!jobInviteData) return;
    
    try {
      setIsSaving(true);
      await apiRequest(`/api/job-invites/${shareToken}`, {
        method: 'PUT',
        data: jobInviteData,
      });
      
      toast({
        title: 'Job Invite Saved',
        description: 'Your job invite has been saved successfully.',
      });
    } catch (error) {
      toast({
        title: 'Save Failed',
        description: 'Failed to save job invite. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const updateArrayItem = (section: keyof JobInviteData, index: number, newValue: string) => {
    if (!jobInviteData) return;
    
    setJobInviteData(prev => {
      if (!prev) return prev;
      const sectionData = prev[section];
      if (Array.isArray(sectionData)) {
        const updated = [...sectionData];
        updated[index] = newValue;
        return { ...prev, [section]: updated };
      }
      return prev;
    });
  };

  const deleteArrayItem = (section: keyof JobInviteData, index: number) => {
    if (!jobInviteData) return;
    
    setJobInviteData(prev => {
      if (!prev) return prev;
      const sectionData = prev[section];
      if (Array.isArray(sectionData)) {
        const updated = sectionData.filter((_, i) => i !== index);
        return { ...prev, [section]: updated };
      }
      return prev;
    });
  };

  const addNewItem = (section: keyof JobInviteData) => {
    if (!jobInviteData || !newItemValue.trim()) return;
    
    setJobInviteData(prev => {
      if (!prev) return prev;
      const sectionData = prev[section];
      if (Array.isArray(sectionData)) {
        return { ...prev, [section]: [...sectionData, newItemValue.trim()] };
      }
      return prev;
    });
    
    setNewItemValue('');
    setNewItemSection(null);
  };

  const renderArraySection = (
    title: string,
    sectionKey: keyof JobInviteData,
    icon: React.ReactNode,
    description?: string
  ) => {
    const items = jobInviteData?.[sectionKey];
    if (!Array.isArray(items)) return null;

    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            {icon}
            {title}
          </CardTitle>
          {description && <p className="text-sm text-gray-600">{description}</p>}
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="flex items-start gap-2 group">
              {editingItem?.section === sectionKey && editingItem.index === index ? (
                <div className="flex-1 flex items-center gap-2">
                  <Textarea
                    value={editingItem.value}
                    onChange={(e) => setEditingItem({ ...editingItem, value: e.target.value })}
                    className="min-h-[60px]"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      updateArrayItem(sectionKey, index, editingItem.value);
                      setEditingItem(null);
                    }}
                  >
                    <Save className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingItem(null)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex-1 p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm">{item}</p>
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingItem({ section: sectionKey, index, value: item })}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteArrayItem(sectionKey, index)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          ))}
          
          {newItemSection === sectionKey ? (
            <div className="flex items-center gap-2 mt-3">
              <Input
                placeholder={`Add new ${title.toLowerCase().slice(0, -1)}`}
                value={newItemValue}
                onChange={(e) => setNewItemValue(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addNewItem(sectionKey)}
              />
              <Button size="sm" onClick={() => addNewItem(sectionKey)}>
                <Save className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setNewItemSection(null);
                  setNewItemValue('');
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNewItemSection(sectionKey)}
              className="w-full"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Item
            </Button>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            Create Job Invite
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-6">
            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button
                onClick={generateJobInvite}
                disabled={isGenerating}
                className="flex items-center gap-2"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Bot className="w-4 h-4" />
                )}
                {isGenerating ? 'Generating...' : 'Generate with AI'}
              </Button>
              
              {jobInviteData && (
                <Button
                  onClick={saveJobInvite}
                  disabled={isSaving}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {isSaving ? 'Saving...' : 'Save Draft'}
                </Button>
              )}
            </div>

            {isLoading && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
            )}

            {jobInviteData && (
              <div className="space-y-6">
                {/* Company Overview Section */}
                <div>
                  <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Building className="w-5 h-5" />
                    Company Overview
                  </h3>
                  
                  <div className="space-y-4">
                    {/* Company Summary */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Company Summary</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          value={jobInviteData.companySummary}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, companySummary: e.target.value } : prev
                          )}
                          className="min-h-[80px]"
                        />
                      </CardContent>
                    </Card>

                    {/* Company Description */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">What We Do</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          value={jobInviteData.companyDescription}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, companyDescription: e.target.value } : prev
                          )}
                          className="min-h-[80px]"
                        />
                      </CardContent>
                    </Card>

                    {/* Company Size */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Company Size</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Input
                          value={jobInviteData.companySize}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, companySize: e.target.value } : prev
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Company Challenges */}
                    {renderArraySection(
                      'Company Challenges',
                      'companyChallenges',
                      <Target className="w-4 h-4" />,
                      'Key challenges the company is facing'
                    )}
                  </div>
                </div>

                <Separator />

                {/* Job Description Section */}
                <div>
                  <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Briefcase className="w-5 h-5" />
                    Job Description
                  </h3>
                  
                  <div className="space-y-4">
                    {/* Job Title */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Job Title</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Input
                          value={jobInviteData.jobTitle}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, jobTitle: e.target.value } : prev
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Candidate-Facing Description */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Candidate-Facing Description</CardTitle>
                        <p className="text-sm text-gray-600">
                          4-5 sentences speaking directly to potential candidates
                        </p>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          value={jobInviteData.candidateFacingDescription}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, candidateFacingDescription: e.target.value } : prev
                          )}
                          className="min-h-[120px]"
                        />
                      </CardContent>
                    </Card>

                    {/* Role Scope */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Role Scope</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          value={jobInviteData.roleScope}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, roleScope: e.target.value } : prev
                          )}
                          className="min-h-[80px]"
                        />
                      </CardContent>
                    </Card>

                    {/* Responsibilities */}
                    {renderArraySection(
                      'Responsibilities',
                      'responsibilities',
                      <Target className="w-4 h-4" />,
                      'Core responsibilities aligned with objectives'
                    )}

                    {/* Requirements */}
                    {renderArraySection(
                      'Requirements',
                      'requirements',
                      <Target className="w-4 h-4" />,
                      'Qualifications and skills needed'
                    )}

                    {/* Working Hours & Timezone */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            Working Hours
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <Input
                            value={jobInviteData.workingHours}
                            onChange={(e) => setJobInviteData(prev => 
                              prev ? { ...prev, workingHours: e.target.value } : prev
                            )}
                          />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg flex items-center gap-2">
                            <MapPin className="w-4 h-4" />
                            Timezone
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <Input
                            value={jobInviteData.timezone}
                            onChange={(e) => setJobInviteData(prev => 
                              prev ? { ...prev, timezone: e.target.value } : prev
                            )}
                          />
                        </CardContent>
                      </Card>
                    </div>

                    {/* Additional Expectations */}
                    {renderArraySection(
                      'Additional Expectations',
                      'additionalExpectations',
                      <Target className="w-4 h-4" />,
                      'Other expectations and requirements'
                    )}
                  </div>
                </div>
              </div>
            )}

            {!jobInviteData && !isLoading && (
              <Card>
                <CardContent className="text-center py-8">
                  <Briefcase className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Job Invite Yet</h3>
                  <p className="text-gray-600 mb-4">
                    Generate an AI-powered job invite based on your workflow analysis data.
                  </p>
                  <Button onClick={generateJobInvite} disabled={isGenerating}>
                    <Bot className="w-4 h-4 mr-2" />
                    Generate Job Invite
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {jobInviteData && (
            <Button onClick={saveJobInvite} disabled={isSaving}>
              {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Create Job Invite
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}