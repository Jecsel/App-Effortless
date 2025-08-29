import { QueryClient, QueryFunction } from "@tanstack/react-query";
import * as Sentry from "@sentry/react";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // Dispatch custom event for 401 errors
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('unauthorized', { detail: { status: 401 } }));
    }
    
    const text = (await res.text()) || res.statusText;
    const error = new Error(`${res.status}: ${text}`);
    
    // Don't send expected 404s for sales analysis to Sentry to reduce noise
    const isExpected404 = res.status === 404 && 
      (res.url.includes('/sales-analysis') && 
       text.includes('Sales analysis not found'));
    
    if (!isExpected404) {
      // Add Sentry context for API errors
      Sentry.setTag("apiError", true);
      Sentry.setContext("api", {
        url: res.url,
        status: res.status,
        statusText: res.statusText
      });
      Sentry.captureException(error);
    }
    
    throw error;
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
  
  // Check if response is JSON before parsing
  const contentType = res.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    return await res.json();
  } else {
    // If we get HTML, likely a redirect or error page
    const text = await res.text();
    console.error('Expected JSON but got:', text.substring(0, 200));
    throw new Error('Server returned an invalid response. Please try again.');
  }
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

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
