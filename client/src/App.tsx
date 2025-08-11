import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { lazy, Suspense } from "react";
import Header from "@/components/header";
import MobileNav from "@/components/mobile-nav";
import { useIsMobile } from "@/hooks/use-mobile";
import LoadingOverlay from "@/components/loading-overlay";
import { SessionErrorHandler } from "@/components/session-error-handler";
import { canAccessRoute } from "@/config/navigation";
import { useLocation } from "wouter";

// Eagerly loaded core pages
import Dashboard from "@/pages/dashboard";
import LoginPage from "@/pages/login";
import UnauthorizedPage from "@/pages/unauthorized";
import NotFound from "@/pages/not-found";

// Lazy load all other pages for better performance
const Meetings = lazy(() => import("@/pages/meetings"));
const Analytics = lazy(() => import("@/pages/analytics"));
const Setup = lazy(() => import("@/pages/setup"));
const AccountPage = lazy(() => import("@/pages/account").then(m => ({ default: m.AccountPage })));
const Customers = lazy(() => import("@/pages/customers"));
const AutoMatchPage = lazy(() => import("@/pages/auto-match"));
const OpportunityMapping = lazy(() => import("@/pages/opportunity-mapping"));
const SharedAnalysisPage = lazy(() => import("@/pages/shared-analysis"));
const SyncManagement = lazy(() => import("@/pages/sync-management"));
const SmartFormDemo = lazy(() => import("@/pages/smart-form-demo"));
const PhaseTwoDemoPage = lazy(() => import("@/pages/phase-two-demo"));
const PhaseThreeDemoPage = lazy(() => import("@/pages/phase-three-demo"));
const TradieVATestHub = lazy(() => import("@/pages/tradieva-test-hub").then(m => ({ default: m.TradieVATestHub })));
const OAuthTest = lazy(() => import("@/pages/oauth-test"));
const DebugPage = lazy(() => import("@/pages/DebugPage").then(m => ({ default: m.DebugPage })));
const CacheManagement = lazy(() => import("@/pages/cache-management"));
const MeetingDebugPage = lazy(() => import("@/pages/meeting-debug"));
const EmailManagement = lazy(() => import("@/pages/email-management"));

// Component to check if user has access to a route
function RoleProtectedRoute({ path, component: Component, ...props }: any) {
  const { user } = useAuth();
  
  if (!user || !canAccessRoute(path, user.role)) {
    return <UnauthorizedPage />;
  }
  
  return <Route path={path} component={Component} {...props} />;
}

function ProtectedRouter() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return <LoadingOverlay message="Loading..." />;
  }

  if (!user) {
    return <LoginPage />;
  }

  // Check if user has access to current route (skip for shared-analysis)
  if (!location.startsWith('/shared-analysis/') && !canAccessRoute(location, user.role)) {
    return <UnauthorizedPage />;
  }

  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/dashboard" component={Dashboard} />
      
      {/* Lazy loaded routes wrapped in Suspense */}
      <Route path="/meetings">
        <Suspense fallback={<LoadingOverlay message="Loading meetings..." />}>
          <Meetings />
        </Suspense>
      </Route>
      <Route path="/meetings/:id">
        {(params) => (
          <Suspense fallback={<LoadingOverlay message="Loading meetings..." />}>
            <Meetings />
          </Suspense>
        )}
      </Route>
      <Route path="/customers">
        <Suspense fallback={<LoadingOverlay message="Loading customers..." />}>
          <Customers />
        </Suspense>
      </Route>
      <Route path="/analytics">
        <Suspense fallback={<LoadingOverlay message="Loading analytics..." />}>
          <Analytics />
        </Suspense>
      </Route>
      <Route path="/auto-match">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <AutoMatchPage />
        </Suspense>
      </Route>
      <Route path="/opportunity-mapping">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <OpportunityMapping />
        </Suspense>
      </Route>
      <Route path="/sync-management">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <SyncManagement />
        </Suspense>
      </Route>
      <Route path="/cache-management">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <CacheManagement />
        </Suspense>
      </Route>
      <Route path="/meeting-debug">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <MeetingDebugPage />
        </Suspense>
      </Route>
      <Route path="/smart-form-demo">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <SmartFormDemo />
        </Suspense>
      </Route>
      <Route path="/phase-two-demo">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <PhaseTwoDemoPage />
        </Suspense>
      </Route>
      <Route path="/phase-three-demo">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <PhaseThreeDemoPage />
        </Suspense>
      </Route>
      <Route path="/tradieva-test-hub">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <TradieVATestHub />
        </Suspense>
      </Route>
      <Route path="/oauth-test">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <OAuthTest />
        </Suspense>
      </Route>
      <Route path="/debug">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <DebugPage />
        </Suspense>
      </Route>
      <Route path="/shared-analysis/:meetingId">
        {(params) => (
          <Suspense fallback={<LoadingOverlay message="Loading analysis..." />}>
            <SharedAnalysisPage meetingId={params.meetingId ? parseInt(params.meetingId) : undefined} />
          </Suspense>
        )}
      </Route>
      <Route path="/setup">
        <Suspense fallback={<LoadingOverlay message="Loading setup..." />}>
          <Setup />
        </Suspense>
      </Route>
      <Route path="/account">
        <Suspense fallback={<LoadingOverlay message="Loading account..." />}>
          <AccountPage />
        </Suspense>
      </Route>
      <Route path="/email-management">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <EmailManagement />
        </Suspense>
      </Route>
      <Route path="/login">
        {/* Redirect logged-in users away from login page */}
        <Dashboard />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  const isMobile = useIsMobile();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-surface">
      {user && <Header />}
      <main className={`max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6 ${user ? 'py-8' : ''} ${isMobile && user ? 'pb-20' : ''}`}>
        <ProtectedRouter />
      </main>
      {user && isMobile && <MobileNav />}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Switch>
            {/* Public route for shared analysis */}
            <Route path="/share/:token" component={SharedAnalysisPage} />
            {/* All other routes require authentication */}
            <Route component={AppContent} />
          </Switch>
          <Toaster />
          <SessionErrorHandler />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
