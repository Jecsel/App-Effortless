import type { Analysis } from "@shared/schema";

interface KeyInsightsProps {
  analyses: Analysis[];
}

export default function KeyInsights({ analyses }: KeyInsightsProps) {
  if (analyses.length === 0) {
    return (
      <section className="mb-8">
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Key Insights & Phrases</h3>
          <div className="text-center py-8">
            <p className="text-gray-500">No insights available. Analyze some meetings first.</p>
          </div>
        </div>
      </section>
    );
  }

  // Aggregate keywords from all analyses
  const allKeywords = new Map<string, number>();
  analyses.forEach(analysis => {
    analysis.keywords.forEach(keyword => {
      const current = allKeywords.get(keyword.word) || 0;
      allKeywords.set(keyword.word, current + keyword.count);
    });
  });

  const topKeywords = Array.from(allKeywords.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Get recent action items
  const recentActionItems = analyses
    .flatMap(analysis => analysis.actionItems)
    .slice(0, 5);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-error';
      case 'medium':
        return 'bg-warning';
      default:
        return 'bg-success';
    }
  };

  const maxCount = Math.max(...topKeywords.map(k => k.count), 1);

  return (
    <section className="mb-8">
      <div className="bg-white rounded-lg shadow-material-1 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-6">Key Insights & Phrases</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Top Keywords */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-4">Most Mentioned Keywords</h4>
            <div className="space-y-3">
              {topKeywords.length === 0 ? (
                <p className="text-sm text-gray-500">No keywords identified yet</p>
              ) : (
                topKeywords.map((keyword, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">{keyword.word}</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-20 bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-primary h-2 rounded-full" 
                          style={{ width: `${(keyword.count / maxCount) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-gray-600">{keyword.count}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          
          {/* Action Items */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-4">Suggested Action Items</h4>
            <div className="space-y-3">
              {recentActionItems.length === 0 ? (
                <p className="text-sm text-gray-500">No action items identified yet</p>
              ) : (
                recentActionItems.map((item, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className={`w-2 h-2 ${getPriorityColor(item.priority)} rounded-full mt-2 flex-shrink-0`}></div>
                    <div>
                      <p className="text-sm text-gray-900">{item.item}</p>
                      <p className="text-xs text-gray-500">{item.context}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
