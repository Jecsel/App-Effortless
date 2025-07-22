import { Phone, TrendingUp, Heart, Clock } from "lucide-react";

interface DashboardStatsProps {
  stats?: {
    totalCalls: number;
    avgTalkRatio: number;
    avgSentiment: number;
    avgDuration: number;
  };
}

export default function DashboardStats({ stats }: DashboardStatsProps) {
  const defaultStats = {
    totalCalls: 0,
    avgTalkRatio: 0,
    avgSentiment: 5.0,
    avgDuration: 0,
  };

  const data = stats || defaultStats;

  return (
    <section className="mb-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                <Phone className="text-primary w-4 h-4" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Calls</p>
              <p className="text-2xl font-semibold text-gray-900">{data.totalCalls}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-success/10 rounded-lg flex items-center justify-center">
                <TrendingUp className="text-success w-4 h-4" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Avg. Talk Ratio</p>
              <p className="text-2xl font-semibold text-gray-900">{data.avgTalkRatio}%</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-warning/10 rounded-lg flex items-center justify-center">
                <Heart className="text-warning w-4 h-4" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Avg. Sentiment</p>
              <p className="text-2xl font-semibold text-gray-900">{data.avgSentiment}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-material-1 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-error/10 rounded-lg flex items-center justify-center">
                <Clock className="text-error w-4 h-4" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Avg. Duration</p>
              <p className="text-2xl font-semibold text-gray-900">{data.avgDuration}m</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
