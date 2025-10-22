import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Database } from "lucide-react";
import { cn } from "@/lib/utils";

export default function DatabaseEnvBadge() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/environment"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  if (isLoading || !data) {
    return null;
  }

  const isProduction = data.databaseEnv === 'production';
  const isForced = data.isForced;

  return (
    <div className="flex items-center gap-2">
      <Badge 
        variant={isProduction ? "destructive" : "secondary"}
        className={cn(
          "flex items-center gap-1",
          isProduction && "bg-red-500 hover:bg-red-600",
          !isProduction && "bg-blue-500 hover:bg-blue-600 text-white",
          isForced && "ring-2 ring-yellow-500"
        )}
      >
        <Database className="h-3 w-3" />
        <span className="text-xs font-medium">
          DB: {data.databaseEnv.toUpperCase()}
          {isForced && " (FORCED)"}
        </span>
      </Badge>
      {isForced && (
        <span className="text-xs text-yellow-600" title={data.message}>
          ⚠️
        </span>
      )}
    </div>
  );
}