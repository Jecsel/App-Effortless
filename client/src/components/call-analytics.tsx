import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ThumbsUp } from "lucide-react";
import type { Analysis } from "@shared/schema";

interface CallAnalyticsProps {
  analyses: Analysis[];
}

export default function CallAnalytics({ analyses }: CallAnalyticsProps) {
  if (analyses.length === 0) {
    return (
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Talk Time Analysis</h3>
          <div className="text-center py-8">
            <p className="text-gray-500">No call data available</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Sentiment Trends</h3>
          <div className="text-center py-8">
            <p className="text-gray-500">No sentiment data available</p>
          </div>
        </div>
      </section>
    );
  }

  const avgTalkRatio = analyses.reduce((sum, a) => sum + a.talkTimeRatio, 0) / analyses.length;
  const avgSentiment = analyses.reduce((sum, a) => sum + (a.sentimentBreakdown.positive || 0), 0) / analyses.length;
  const avgNeutral = analyses.reduce((sum, a) => sum + (a.sentimentBreakdown.neutral || 0), 0) / analyses.length;
  const avgNegative = analyses.reduce((sum, a) => sum + (a.sentimentBreakdown.negative || 0), 0) / analyses.length;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
      {/* Talk Time Analysis */}
      <div className="bg-white rounded-lg shadow-material-1 p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-medium text-gray-900">Talk Time Analysis</h3>
          <Select defaultValue="week">
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Last 7 Days</SelectItem>
              <SelectItem value="month">Last 30 Days</SelectItem>
              <SelectItem value="quarter">Last 90 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">You</span>
            <div className="flex-1 mx-4">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-primary h-2 rounded-full" 
                  style={{ width: `${100 - avgTalkRatio}%` }}
                ></div>
              </div>
            </div>
            <span className="text-sm font-medium text-gray-900">{Math.round(100 - avgTalkRatio)}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Customer</span>
            <div className="flex-1 mx-4">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-success h-2 rounded-full" 
                  style={{ width: `${avgTalkRatio}%` }}
                ></div>
              </div>
            </div>
            <span className="text-sm font-medium text-gray-900">{Math.round(avgTalkRatio)}%</span>
          </div>
        </div>
        
        {avgTalkRatio > 60 && (
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center">
              <ThumbsUp className="text-success mr-2 h-4 w-4" />
              <div>
                <p className="text-sm font-medium text-gray-900">Great listening ratio!</p>
                <p className="text-xs text-gray-600">Customers spoke {Math.round(avgTalkRatio)}% of the time on average</p>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Sentiment Trends */}
      <div className="bg-white rounded-lg shadow-material-1 p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-medium text-gray-900">Sentiment Trends</h3>
          <div className="flex space-x-2">
            <div className="flex items-center">
              <div className="w-3 h-3 bg-success rounded-full mr-2"></div>
              <span className="text-xs text-gray-600">Positive</span>
            </div>
            <div className="flex items-center">
              <div className="w-3 h-3 bg-warning rounded-full mr-2"></div>
              <span className="text-xs text-gray-600">Neutral</span>
            </div>
            <div className="flex items-center">
              <div className="w-3 h-3 bg-error rounded-full mr-2"></div>
              <span className="text-xs text-gray-600">Negative</span>
            </div>
          </div>
        </div>
        
        {/* Simple visualization using recent analyses */}
        <div className="h-40 flex items-end justify-between space-x-2">
          {analyses.slice(-5).map((analysis, index) => {
            const positiveHeight = (analysis.sentimentBreakdown.positive / 100) * 120;
            return (
              <div key={index} className="flex flex-col items-center">
                <div 
                  className="w-6 bg-success rounded-t" 
                  style={{ height: `${Math.max(positiveHeight, 10)}px` }}
                ></div>
                <span className="text-xs text-gray-600 mt-2">Call {index + 1}</span>
              </div>
            );
          })}
        </div>
        
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-lg font-semibold text-success">{Math.round(avgSentiment)}%</p>
            <p className="text-xs text-gray-600">Positive</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold text-warning">{Math.round(avgNeutral)}%</p>
            <p className="text-xs text-gray-600">Neutral</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold text-error">{Math.round(avgNegative)}%</p>
            <p className="text-xs text-gray-600">Negative</p>
          </div>
        </div>
      </div>
    </section>
  );
}
