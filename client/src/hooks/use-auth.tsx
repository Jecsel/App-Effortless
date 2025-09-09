import { createContext, useContext, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface User {
  id: number;
  username: string;
  role: string; // 'admin' or 'manager'
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const queryClient = useQueryClient();

  const { isLoading, data } = useQuery({
    queryKey: ['/api/auth/me'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/auth/me', { credentials: 'include' });
        if (response.ok) {
          const data = await response.json();
          return data.user;
        } else {
          return null;
        }
      } catch {
        return null;
      }
    },
    retry: false,
    refetchOnWindowFocus: false,
    // Prevent this query from being invalidated by other query failures
    staleTime: Infinity,
    gcTime: Infinity,
    // Never refetch this query automatically
    refetchInterval: false,
    refetchIntervalInBackground: false,
    refetchOnMount: true,
    refetchOnReconnect: true,
  });

  // Keep local state in sync with query data
  useEffect(() => {
    setUser(data || null);
    // Mark that user has had a session if authenticated
    if (data) {
      localStorage.setItem('hadSession', 'true');
    }
  }, [data]);

  const login = (user: User) => {
    setUser(user);
    // Mark that user has had a session (for session expiry detection)
    localStorage.setItem('hadSession', 'true');
    // Update the query cache with the user data to avoid refetch
    queryClient.setQueryData(['/api/auth/me'], user);
  };

  const logout = async () => {
    // Clear local state and cache
    setUser(null);
    localStorage.removeItem('hadSession');
    queryClient.removeQueries({ queryKey: ['/api/auth/me'] });
    queryClient.invalidateQueries({ 
      predicate: (query) => {
        const key = query.queryKey[0] as string;
        return !!(key && (
          key.includes('/api/ghl') || 
          key.includes('/api/meetings') || 
          key.includes('/api/dashboard')
        ));
      }
    });
    
    // Redirect to Auth0 logout endpoint
    window.location.href = '/auth/logout';
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}