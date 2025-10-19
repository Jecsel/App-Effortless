import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CheckCircle2, XCircle, ArrowRight } from 'lucide-react';

interface TaskSection {
  id: string;
  title: string;
  content: string;
}

interface TasksComparisonDialogProps {
  open: boolean;
  onClose: () => void;
  currentTasks: TaskSection[];
  newTasks: TaskSection[];
  onKeepCurrent: () => void;
  onUseNew: () => void;
  isProcessing?: boolean;
}

export function TasksComparisonDialog({
  open,
  onClose,
  currentTasks,
  newTasks,
  onKeepCurrent,
  onUseNew,
  isProcessing = false,
}: TasksComparisonDialogProps) {
  const [viewMode, setViewMode] = useState<'side-by-side' | 'tabs'>('tabs');

  const renderTaskSections = (sections: TaskSection[]) => (
    <div className="space-y-4">
      {sections.map((section) => (
        <div key={section.id} className="border rounded-lg p-4 bg-gray-50">
          <h4 className="font-mono text-sm uppercase tracking-wider text-gray-700 mb-2">
            {section.title}
          </h4>
          <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-gray-800">
            {section.content}
          </pre>
        </div>
      ))}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Compare Key Tasks Versions</DialogTitle>
          <p className="text-sm text-gray-600 mt-2">
            Review and choose between your current tasks and the newly generated version
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {viewMode === 'tabs' ? (
            <Tabs defaultValue="current" className="h-full flex flex-col">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="current" className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Current Tasks
                </TabsTrigger>
                <TabsTrigger value="new" className="flex items-center gap-2">
                  <ArrowRight className="h-4 w-4" />
                  New Tasks
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="current" className="flex-1 overflow-hidden mt-4">
                <ScrollArea className="h-full pr-4">
                  {renderTaskSections(currentTasks)}
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="new" className="flex-1 overflow-hidden mt-4">
                <ScrollArea className="h-full pr-4">
                  {renderTaskSections(newTasks)}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          ) : (
            <div className="grid grid-cols-2 gap-4 h-full">
              <div className="flex flex-col">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Current Tasks
                </h3>
                <ScrollArea className="flex-1 pr-4 border rounded-lg p-4">
                  {renderTaskSections(currentTasks)}
                </ScrollArea>
              </div>
              
              <div className="flex flex-col">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <ArrowRight className="h-4 w-4" />
                  New Tasks
                </h3>
                <ScrollArea className="flex-1 pr-4 border rounded-lg p-4">
                  {renderTaskSections(newTasks)}
                </ScrollArea>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-4 border-t">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setViewMode(viewMode === 'tabs' ? 'side-by-side' : 'tabs')}
            >
              {viewMode === 'tabs' ? 'Side by Side View' : 'Tab View'}
            </Button>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={onKeepCurrent}
              disabled={isProcessing}
              data-testid="button-keep-current"
            >
              <XCircle className="h-4 w-4 mr-2" />
              Keep Current Tasks
            </Button>
            
            <Button
              onClick={onUseNew}
              disabled={isProcessing}
              data-testid="button-use-new"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Use New Tasks
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}