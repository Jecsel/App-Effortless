import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Meetings from "@/pages/meetings";
import Analytics from "@/pages/analytics";
import Setup from "@/pages/setup";
import { AccountPage } from "@/pages/account";
import LoginPage from "@/pages/login";
import UnauthorizedPage from "@/pages/unauthorized";
import Customers from "@/pages/customers";
import AutoMatchPage from "@/pages/auto-match";
import OpportunityMapping from "@/pages/opportunity-mapping";
import SharedAnalysisPage from "@/pages/shared-analysis";
import SyncManagement from "@/pages/sync-management";
import SyncTimeline from "@/pages/sync-timeline";
import SmartFormDemo from "@/pages/smart-form-demo";
import PhaseTwoDemoPage from "@/pages/phase-two-demo";
import PhaseThreeDemoPage from "@/pages/phase-three-demo";
import { TradieVATestHub } from "@/pages/tradieva-test-hub";
import FieldVersionDemo from "@/pages/FieldVersionDemo";
import OAuthTest from "@/pages/oauth-test";
import { DebugPage } from "@/pages/DebugPage";
import CacheManagement from "@/pages/cache-management";
import MeetingDebugPage from "@/pages/meeting-debug";
import EmailManagement from "@/pages/email-management";
import TranscriptManager from "@/pages/transcript-manager";
import Header from "@/components/header";
import MobileNav from "@/components/mobile-nav";
import { useIsMobile } from "@/hooks/use-mobile";
import LoadingOverlay from "@/components/loading-overlay";
import { SessionErrorHandler } from "@/components/session-error-handler";
import { canAccessRoute } from "@/config/navigation";
import { useLocation } from "wouter";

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
      <Route path="/meetings" component={Meetings} />
      <Route path="/meetings/:id" component={Meetings} />
      <Route path="/customers" component={Customers} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/auto-match" component={AutoMatchPage} />
      <Route path="/opportunity-mapping" component={OpportunityMapping} />
      <Route path="/sync-management" component={SyncManagement} />
      <Route path="/sync-timeline" component={SyncTimeline} />
      <Route path="/transcript-manager" component={TranscriptManager} />
      <Route path="/cache-management" component={CacheManagement} />
      <Route path="/meeting-debug" component={MeetingDebugPage} />
      <Route path="/smart-form-demo" component={SmartFormDemo} />
      <Route path="/phase-two-demo" component={PhaseTwoDemoPage} />
      <Route path="/phase-three-demo" component={PhaseThreeDemoPage} />
      <Route path="/field-version-demo" component={FieldVersionDemo} />
      <Route path="/tradieva-test-hub" component={TradieVATestHub} />
      <Route path="/oauth-test" component={OAuthTest} />
      <Route path="/debug" component={DebugPage} />
      <Route path="/shared-analysis/:meetingId">
        {(params) => <SharedAnalysisPage meetingId={params.meetingId ? parseInt(params.meetingId) : undefined} />}
      </Route>
      <Route path="/setup" component={Setup} />
      <Route path="/account" component={AccountPage} />
      <Route path="/email-management" component={EmailManagement} />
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
            {/* Public routes for shared analysis */}
            <Route path="/share/:token">
              {(params) => <SharedAnalysisPage token={params.token} />}
            </Route>
            <Route path="/shared-analysis/:token">
              {(params) => <SharedAnalysisPage token={params.token} />}
            </Route>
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
