import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // Dispatch custom event for 401 errors
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('unauthorized', { detail: { status: 401 } }));
    }
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  url: string,
  options: {
    method?: string;
    data?: unknown;
  } = {},
): Promise<any> {
  const { method = "GET", data } = options;
  
  // Ensure URL is relative for production
  const apiUrl = url.startsWith('/') ? url : `/${url}`;
  
  const res = await fetch(apiUrl, {
    method,
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      "Accept": "application/json"
    },
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return await res.json();
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Ensure proper URL formatting for production
    const url = queryKey.join("/") as string;
    const apiUrl = url.startsWith('/') ? url : `/${url}`;
    
    const res = await fetch(apiUrl, {
      credentials: "include",
      headers: {
        "Accept": "application/json"
      }
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

// Optimized caching configuration
const CACHE_TIMES = {
  // Data that rarely changes - cache for 1 hour
  static: 60 * 60 * 1000, // 1 hour
  // Data that changes occasionally - cache for 5 minutes  
  dynamic: 5 * 60 * 1000, // 5 minutes
  // Real-time data - cache for 30 seconds
  realtime: 30 * 1000, // 30 seconds
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      // Default cache settings - data is fresh for 5 minutes
      staleTime: CACHE_TIMES.dynamic,
      // Keep data in cache for 10 minutes even if unused (gcTime in v5)
      gcTime: 10 * 60 * 1000,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

// Helper function to get cache settings based on data type
export function getCacheSettings(type: 'static' | 'dynamic' | 'realtime') {
  return {
    staleTime: CACHE_TIMES[type],
    gcTime: CACHE_TIMES[type] * 2, // Keep in cache for 2x the stale time
  };
}
