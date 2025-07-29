// Step 6: Thank You component for 6-step shared analysis workflow
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  CheckCircle, 
  Calendar, 
  Download, 
  Star, 
  Clock,
  Target,
  TrendingUp,
  Users,
  Loader2
} from 'lucide-react';

interface StepThankYouProps {
  shareToken: string;
  workflowData: any;
  onComplete: () => void;
  onBack: () => void;
  isCompleting?: boolean;
}

export function StepThankYou({
  shareToken,
  workflowData,
  onComplete,
  onBack,
  isCompleting = false
}: StepThankYouProps) {
  const [showCalendar, setShowCalendar] = useState(false);
  const [isBookingMeeting, setIsBookingMeeting] = useState(false);

  const step1Data = workflowData.step1 || {};
  const step2Data = workflowData.step2 || {};
  const step3Data = workflowData.step3 || {};
  const step4Data = workflowData.step4 || {};

  const analysisStats = {
    challenges: step3Data.currentChallenges?.length || 0,
    goals: step3Data.goals12Months?.length || 0,
    objectives: step4Data.coreObjectives?.length || 0,
    tasks: step4Data.keyTasks?.length || 0,
    estimatedHours: step4Data.keyTasks?.reduce((sum: number, task: any) => sum + (task.estimatedHours || 0), 0) || 0
  };

  const handleCompleteAnalysis = () => {
    onComplete();
  };

  const handleBookKickoffMeeting = () => {
    setIsBookingMeeting(true);
    setShowCalendar(true);
  };

  const handleDownloadSummary = () => {
    // This would generate and download a PDF summary
    console.log('Downloading summary for:', shareToken);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Success Header */}
      <div className="text-center space-y-4">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>
        <h2 className="text-3xl font-bold text-gray-900">Analysis Complete!</h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Congratulations! You've successfully completed your comprehensive business analysis. 
          Your insights are now ready to drive meaningful improvements.
        </p>
        
        <div className="flex items-center justify-center gap-4 pt-4">
          <Badge className="bg-green-100 text-green-800 text-sm px-3 py-1">
            <Star className="w-4 h-4 mr-1" />
            Analysis Complete
          </Badge>
          <Badge variant="outline" className="text-sm px-3 py-1">
            <Clock className="w-4 h-4 mr-1" />
            Ready for Implementation
          </Badge>
        </div>
      </div>

      {/* Analysis Summary Stats */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl text-center">Your Analysis Summary</CardTitle>
          <CardDescription className="text-center">
            Here's what we discovered together
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-red-50 rounded-lg">
              <div className="text-2xl font-bold text-red-600">{analysisStats.challenges}</div>
              <div className="text-sm text-gray-600">Challenges Identified</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{analysisStats.goals}</div>
              <div className="text-sm text-gray-600">12-Month Goals</div>
            </div>
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{analysisStats.objectives}</div>
              <div className="text-sm text-gray-600">Core Objectives</div>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">{analysisStats.tasks}</div>
              <div className="text-sm text-gray-600">Action Tasks</div>
            </div>
          </div>

          {analysisStats.estimatedHours > 0 && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg text-center">
              <div className="text-lg font-semibold text-gray-900">
                Total Implementation Time: {analysisStats.estimatedHours} hours
              </div>
              <div className="text-sm text-gray-600 mt-1">
                Estimated time to complete all identified tasks
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Next Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            What Happens Next?
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-4 p-4 bg-blue-50 rounded-lg">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">1</span>
              </div>
              <div>
                <h4 className="font-medium text-blue-900">Analysis Review</h4>
                <p className="text-sm text-blue-700">
                  Our team will review your analysis and prepare personalized recommendations.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-green-50 rounded-lg">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <span className="text-green-600 font-semibold">2</span>
              </div>
              <div>
                <h4 className="font-medium text-green-900">Strategy Session</h4>
                <p className="text-sm text-green-700">
                  We'll schedule a follow-up meeting to discuss your implementation strategy.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-purple-50 rounded-lg">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                <span className="text-purple-600 font-semibold">3</span>
              </div>
              <div>
                <h4 className="font-medium text-purple-900">Implementation Support</h4>
                <p className="text-sm text-purple-700">
                  Get ongoing support as you implement the recommended solutions.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Book Your Strategy Session
            </CardTitle>
            <CardDescription>
              Schedule a follow-up meeting to discuss your implementation plan
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!showCalendar ? (
              <Button 
                onClick={handleBookKickoffMeeting}
                className="w-full bg-blue-600 hover:bg-blue-700"
                disabled={isBookingMeeting}
              >
                {isBookingMeeting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Calendar className="w-4 h-4 mr-2" />
                )}
                Book Strategy Session
              </Button>
            ) : (
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg text-center">
                  <p className="text-sm text-gray-600 mb-3">
                    Select a convenient time for your strategy session:
                  </p>
                  {/* Embedded calendar would go here */}
                  <div className="bg-white border border-gray-200 rounded-lg h-96 flex items-center justify-center">
                    <div className="text-center">
                      <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">Calendar Integration</p>
                      <p className="text-sm text-gray-400">
                        Real calendar booking system would be embedded here
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Download className="w-5 h-5" />
              Download Your Results
            </CardTitle>
            <CardDescription>
              Get a comprehensive PDF summary of your analysis
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleDownloadSummary}
              variant="outline"
              className="w-full"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Summary Report
            </Button>
            
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600">
                Your summary includes all analysis data, objectives, tasks, and recommendations.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Personal Thank You */}
      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <h3 className="text-xl font-semibold text-gray-900">
              Thank You, {step1Data.fullName || 'Valued Client'}!
            </h3>
            <p className="text-gray-600 max-w-2xl mx-auto">
              We appreciate the time you've invested in this comprehensive analysis. Your detailed responses 
              will help us create a tailored strategy that addresses your specific challenges and goals.
            </p>
            
            <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
              <Users className="w-4 h-4" />
              <span>Industry: {step2Data.industryType || 'Business'}</span>
              <span>•</span>
              <Target className="w-4 h-4" />
              <span>{analysisStats.objectives} objectives defined</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Final Action */}
      <div className="flex justify-between pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Summary
        </Button>
        
        <Button 
          onClick={handleCompleteAnalysis}
          disabled={isCompleting}
          className="px-8 bg-green-600 hover:bg-green-700"
        >
          {isCompleting ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <CheckCircle className="w-4 h-4 mr-2" />
          )}
          Complete Analysis
        </Button>
      </div>
    </div>
  );
}