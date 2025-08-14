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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Target,
  Users,
  AlertTriangle,
  CheckCircle2,
  FileText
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
      const response = await apiRequest(`/api/job-invites/${shareToken}/generate`, {
        method: 'POST',
        data: { workflowData },
      });
      
      setJobInviteData(response.jobInvite);
      toast({
        title: 'Job Invite Generated',
        description: 'AI has successfully created your job invite based on the workflow analysis.',
      });
    } catch (error) {
      toast({
        title: 'Generation Failed',
        description: 'Failed to generate job invite. Please try again.',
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
      <Card className="border-l-4 border-l-blue-500 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="pb-4 bg-gradient-to-r from-blue-50/50 to-transparent">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold text-gray-800">
            <div className="p-2 bg-blue-100 rounded-lg">
              {icon}
            </div>
            {title}
            <Badge variant="secondary" className="ml-auto">
              {items.length} item{items.length !== 1 ? 's' : ''}
            </Badge>
          </CardTitle>
          {description && (
            <p className="text-sm text-gray-600 ml-11">{description}</p>
          )}
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {items.map((item, index) => (
            <div key={index} className="group">
              {editingItem?.section === sectionKey && editingItem.index === index ? (
                <div className="space-y-3 p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
                  <Textarea
                    value={editingItem.value}
                    onChange={(e) => setEditingItem({ ...editingItem, value: e.target.value })}
                    className="min-h-[80px] bg-white border-blue-200 focus:border-blue-400"
                    placeholder="Enter your content..."
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        updateArrayItem(sectionKey, index, editingItem.value);
                        setEditingItem(null);
                      }}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1" />
                      Save Changes
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingItem(null)}
                    >
                      <X className="w-4 h-4 mr-1" />
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors">
                  <div className="flex-1">
                    <p className="text-sm leading-relaxed text-gray-700">{item}</p>
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 hover:bg-blue-100"
                      onClick={() => setEditingItem({ section: sectionKey, index, value: item })}
                    >
                      <Edit className="w-4 h-4 text-blue-600" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 hover:bg-red-100"
                      onClick={() => deleteArrayItem(sectionKey, index)}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
          
          {newItemSection === sectionKey ? (
            <div className="p-4 bg-green-50 rounded-lg border-2 border-green-200 space-y-3">
              <Textarea
                placeholder={`Add new ${title.toLowerCase().slice(0, -1)}...`}
                value={newItemValue}
                onChange={(e) => setNewItemValue(e.target.value)}
                className="min-h-[80px] bg-white border-green-200 focus:border-green-400"
                onKeyPress={(e) => e.key === 'Enter' && e.ctrlKey && addNewItem(sectionKey)}
              />
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  onClick={() => addNewItem(sectionKey)}
                  className="bg-green-600 hover:bg-green-700"
                  disabled={!newItemValue.trim()}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Item
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setNewItemSection(null);
                    setNewItemValue('');
                  }}
                >
                  <X className="w-4 h-4 mr-1" />
                  Cancel
                </Button>
              </div>
              <p className="text-xs text-gray-500">Press Ctrl+Enter to save quickly</p>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNewItemSection(sectionKey)}
              className="w-full border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50 text-gray-600 hover:text-blue-600"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New {title.slice(0, -1)}
            </Button>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Fixed Header */}
        <DialogHeader className="p-6 pb-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 shrink-0">
          <DialogTitle className="flex items-center gap-3 text-xl font-semibold">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Briefcase className="w-6 h-6 text-blue-600" />
            </div>
            Create Job Invite
            {jobInviteData && (
              <Badge className="bg-green-100 text-green-800 ml-auto">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Generated
              </Badge>
            )}
          </DialogTitle>
          
          {/* Sticky Action Buttons */}
          <div className="flex gap-3 mt-4">
            <Button
              onClick={generateJobInvite}
              disabled={isGenerating}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Bot className="w-4 h-4 mr-2" />
              )}
              {isGenerating ? 'Generating with AI...' : 'Generate with AI'}
            </Button>
            
            {jobInviteData && (
              <Button
                onClick={saveJobInvite}
                disabled={isSaving}
                variant="outline"
                className="border-green-200 text-green-700 hover:bg-green-50"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                {isSaving ? 'Saving Draft...' : 'Save Draft'}
              </Button>
            )}
          </div>
        </DialogHeader>

        {/* Scrollable Content Area */}
        <div className="flex-1 min-h-0 overflow-hidden">
          <div className="h-full overflow-y-auto overflow-x-hidden px-6 py-6 scrollbar-thin scrollbar-track-gray-100 scrollbar-thumb-gray-300 hover:scrollbar-thumb-gray-400">
            <div className="space-y-8 pb-4">
              {isLoading && (
                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                  <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
                  <p className="text-gray-600">Loading existing job invite...</p>
                </div>
              )}

              {jobInviteData && (
                <Tabs defaultValue="company" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-8 h-12">
                    <TabsTrigger value="company" className="flex items-center gap-2 text-sm">
                      <Building className="w-4 h-4" />
                      Company Overview
                    </TabsTrigger>
                    <TabsTrigger value="job" className="flex items-center gap-2 text-sm">
                      <Briefcase className="w-4 h-4" />
                      Job Description
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="company" className="space-y-6 mt-0">
                    {/* Company Summary */}
                    <Card className="border-l-4 border-l-blue-500 shadow-sm">
                      <CardHeader className="bg-gradient-to-r from-blue-50/50 to-transparent">
                        <CardTitle className="flex items-center gap-3">
                          <div className="p-2 bg-blue-100 rounded-lg">
                            <FileText className="w-4 h-4 text-blue-600" />
                          </div>
                          Company Summary
                        </CardTitle>
                        <p className="text-sm text-gray-600 ml-11">Brief overview of the company</p>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <Textarea
                          value={jobInviteData.companySummary}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, companySummary: e.target.value } : prev
                          )}
                          className="min-h-[100px] resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Enter a compelling company summary..."
                        />
                      </CardContent>
                    </Card>

                    {/* Company Description */}
                    <Card className="border-l-4 border-l-green-500 shadow-sm">
                      <CardHeader className="bg-gradient-to-r from-green-50/50 to-transparent">
                        <CardTitle className="flex items-center gap-3">
                          <div className="p-2 bg-green-100 rounded-lg">
                            <Building className="w-4 h-4 text-green-600" />
                          </div>
                          What We Do
                        </CardTitle>
                        <p className="text-sm text-gray-600 ml-11">Detailed description of company activities</p>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <Textarea
                          value={jobInviteData.companyDescription}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, companyDescription: e.target.value } : prev
                          )}
                          className="min-h-[100px] resize-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                          placeholder="Describe what your company does..."
                        />
                      </CardContent>
                    </Card>

                    {/* Company Size */}
                    <Card className="border-l-4 border-l-purple-500 shadow-sm">
                      <CardHeader className="bg-gradient-to-r from-purple-50/50 to-transparent">
                        <CardTitle className="flex items-center gap-3">
                          <div className="p-2 bg-purple-100 rounded-lg">
                            <Users className="w-4 h-4 text-purple-600" />
                          </div>
                          Company Size
                        </CardTitle>
                        <p className="text-sm text-gray-600 ml-11">Number of employees or company scale</p>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <Input
                          value={jobInviteData.companySize}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, companySize: e.target.value } : prev
                          )}
                          className="focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          placeholder="e.g., 10-50 employees, Small business, Enterprise..."
                        />
                      </CardContent>
                    </Card>

                    {/* Company Challenges */}
                    {renderArraySection(
                      'Company Challenges',
                      'companyChallenges',
                      <AlertTriangle className="w-4 h-4 text-orange-600" />,
                      'Key challenges and pain points the company is facing'
                    )}
                  </TabsContent>

                  <TabsContent value="job" className="space-y-6 mt-0">
                    {/* Job Title */}
                    <Card className="border-l-4 border-l-indigo-500 shadow-sm">
                      <CardHeader className="bg-gradient-to-r from-indigo-50/50 to-transparent">
                        <CardTitle className="flex items-center gap-3">
                          <div className="p-2 bg-indigo-100 rounded-lg">
                            <Briefcase className="w-4 h-4 text-indigo-600" />
                          </div>
                          Job Title
                        </CardTitle>
                        <p className="text-sm text-gray-600 ml-11">Clear, specific position title</p>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <Input
                          value={jobInviteData.jobTitle}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, jobTitle: e.target.value } : prev
                          )}
                          className="text-lg font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          placeholder="e.g., Senior Marketing Manager, Operations Coordinator..."
                        />
                      </CardContent>
                    </Card>

                    {/* Candidate-Facing Description */}
                    <Card className="border-l-4 border-l-teal-500 shadow-sm">
                      <CardHeader className="bg-gradient-to-r from-teal-50/50 to-transparent">
                        <CardTitle className="flex items-center gap-3">
                          <div className="p-2 bg-teal-100 rounded-lg">
                            <Users className="w-4 h-4 text-teal-600" />
                          </div>
                          Candidate-Facing Description
                        </CardTitle>
                        <p className="text-sm text-gray-600 ml-11">
                          4-5 compelling sentences that speak directly to potential candidates
                        </p>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <Textarea
                          value={jobInviteData.candidateFacingDescription}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, candidateFacingDescription: e.target.value } : prev
                          )}
                          className="min-h-[140px] resize-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                          placeholder="Write an engaging description that will attract the right candidates..."
                        />
                      </CardContent>
                    </Card>

                    {/* Role Scope */}
                    <Card className="border-l-4 border-l-cyan-500 shadow-sm">
                      <CardHeader className="bg-gradient-to-r from-cyan-50/50 to-transparent">
                        <CardTitle className="flex items-center gap-3">
                          <div className="p-2 bg-cyan-100 rounded-lg">
                            <Target className="w-4 h-4 text-cyan-600" />
                          </div>
                          Role Scope
                        </CardTitle>
                        <p className="text-sm text-gray-600 ml-11">Overall scope and impact of the role</p>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <Textarea
                          value={jobInviteData.roleScope}
                          onChange={(e) => setJobInviteData(prev => 
                            prev ? { ...prev, roleScope: e.target.value } : prev
                          )}
                          className="min-h-[100px] resize-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                          placeholder="Describe the scope and reach of this position..."
                        />
                      </CardContent>
                    </Card>

                    {/* Responsibilities */}
                    {renderArraySection(
                      'Key Responsibilities',
                      'responsibilities',
                      <CheckCircle2 className="w-4 h-4 text-green-600" />,
                      'Primary duties and responsibilities for this role'
                    )}

                    {/* Requirements */}
                    {renderArraySection(
                      'Requirements',
                      'requirements',
                      <AlertTriangle className="w-4 h-4 text-amber-600" />,
                      'Essential qualifications, skills, and experience needed'
                    )}

                    {/* Working Hours & Timezone */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card className="border-l-4 border-l-orange-500 shadow-sm">
                        <CardHeader className="bg-gradient-to-r from-orange-50/50 to-transparent">
                          <CardTitle className="flex items-center gap-3">
                            <div className="p-2 bg-orange-100 rounded-lg">
                              <Clock className="w-4 h-4 text-orange-600" />
                            </div>
                            Working Hours
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                          <Input
                            value={jobInviteData.workingHours}
                            onChange={(e) => setJobInviteData(prev => 
                              prev ? { ...prev, workingHours: e.target.value } : prev
                            )}
                            className="focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                            placeholder="e.g., 9 AM - 5 PM, Flexible hours..."
                          />
                        </CardContent>
                      </Card>

                      <Card className="border-l-4 border-l-pink-500 shadow-sm">
                        <CardHeader className="bg-gradient-to-r from-pink-50/50 to-transparent">
                          <CardTitle className="flex items-center gap-3">
                            <div className="p-2 bg-pink-100 rounded-lg">
                              <MapPin className="w-4 h-4 text-pink-600" />
                            </div>
                            Timezone
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                          <Input
                            value={jobInviteData.timezone}
                            onChange={(e) => setJobInviteData(prev => 
                              prev ? { ...prev, timezone: e.target.value } : prev
                            )}
                            className="focus:ring-2 focus:ring-pink-500 focus:border-transparent"
                            placeholder="e.g., Australian Eastern Time, UTC+10..."
                          />
                        </CardContent>
                      </Card>
                    </div>

                    {/* Additional Expectations */}
                    {renderArraySection(
                      'Additional Expectations',
                      'additionalExpectations',
                      <Target className="w-4 h-4 text-violet-600" />,
                      'Additional requirements, expectations, or nice-to-haves'
                    )}
                  </TabsContent>
                </Tabs>
              )}

              {!jobInviteData && !isLoading && (
                <Card className="border-2 border-dashed border-gray-300 bg-gradient-to-br from-gray-50 to-white">
                  <CardContent className="text-center py-16">
                    <div className="space-y-4">
                      <div className="relative">
                        <Bot className="w-20 h-20 mx-auto text-gray-400 mb-4" />
                        <div className="absolute -top-2 -right-2 bg-blue-100 rounded-full p-2">
                          <Briefcase className="w-6 h-6 text-blue-600" />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-2xl font-semibold text-gray-800 mb-2">
                          Ready to Create Your Job Invite?
                        </h3>
                        <p className="text-gray-600 max-w-md mx-auto mb-6">
                          Our AI will analyze your workflow data and generate a comprehensive, 
                          professional job invite tailored to your specific needs.
                        </p>
                      </div>
                      <Button 
                        onClick={generateJobInvite} 
                        disabled={isGenerating}
                        size="lg"
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-8 py-3"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Generating with AI...
                          </>
                        ) : (
                          <>
                            <Bot className="w-5 h-5 mr-2" />
                            Generate Job Invite with AI
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>

        {/* Fixed Footer */}
        <DialogFooter className="p-6 pt-4 border-t bg-gray-50 shrink-0">
          <Button variant="outline" onClick={onClose} className="px-6">
            Cancel
          </Button>
          {jobInviteData && (
            <Button 
              onClick={saveJobInvite} 
              disabled={isSaving}
              className="bg-green-600 hover:bg-green-700 px-6"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Create Job Invite
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}