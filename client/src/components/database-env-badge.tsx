import { useQuery } from "@tanstack/react-query";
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
    <div 
      className={cn(
        "w-2 h-2 rounded-full",
        isProduction ? "bg-red-500" : "bg-blue-500",
        isForced && "ring-2 ring-yellow-400 ring-offset-1"
      )}
      title={`Database: ${data.databaseEnv}${isForced ? ' (manually configured)' : ''}`}
      aria-label={`Database environment indicator: ${data.databaseEnv}`}
    />
  );
}