import { Switch, Route } from "wouter";
import { lazy, Suspense } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import Header from "@/components/header";
import MobileNav from "@/components/mobile-nav";
import { useIsMobile } from "@/hooks/use-mobile";
import LoadingOverlay from "@/components/loading-overlay";
import { SessionErrorHandler } from "@/components/session-error-handler";
import { canAccessRoute } from "@/config/navigation";
import { useLocation, useParams } from "wouter";

// Lazy load all pages for better performance
const Dashboard = lazy(() => import("@/pages/dashboard"));
const Meetings = lazy(() => import("@/pages/meetings"));
const Analytics = lazy(() => import("@/pages/analytics"));
const Setup = lazy(() => import("@/pages/setup"));
const AccountPage = lazy(() => import("@/pages/account").then(module => ({ default: module.AccountPage })));
const LoginPage = lazy(() => import("@/pages/login"));
const UnauthorizedPage = lazy(() => import("@/pages/unauthorized"));
const NotFound = lazy(() => import("@/pages/not-found"));
const Customers = lazy(() => import("@/pages/customers"));
const AutoMatchPage = lazy(() => import("@/pages/auto-match"));
const OpportunityMapping = lazy(() => import("@/pages/opportunity-mapping"));
const SharedAnalysisPage = lazy(() => import("@/pages/shared-analysis"));
const SyncManagement = lazy(() => import("@/pages/sync-management"));
const SyncTimeline = lazy(() => import("@/pages/sync-timeline"));
const SmartFormDemo = lazy(() => import("@/pages/smart-form-demo"));
const PhaseTwoDemoPage = lazy(() => import("@/pages/phase-two-demo"));
const PhaseThreeDemoPage = lazy(() => import("@/pages/phase-three-demo"));
const TradieVATestHub = lazy(() => import("@/pages/tradieva-test-hub").then(module => ({ default: module.TradieVATestHub })));
const FieldVersionDemo = lazy(() => import("@/pages/FieldVersionDemo"));
const OAuthTest = lazy(() => import("@/pages/oauth-test"));
const DebugPage = lazy(() => import("@/pages/DebugPage").then(module => ({ default: module.DebugPage })));
const CacheManagement = lazy(() => import("@/pages/cache-management"));
const MeetingDebugPage = lazy(() => import("@/pages/meeting-debug"));
const EmailManagement = lazy(() => import("@/pages/email-management"));
const TranscriptManager = lazy(() => import("@/pages/transcript-manager"));
const DebugMonitor = lazy(() => import("@/pages/debug-monitor"));
const TestSms = lazy(() => import("@/pages/TestSms"));
const ApiKeys = lazy(() => import("@/pages/api-keys"));
const ApiTest = lazy(() => import("@/pages/api-test"));
const ApiDocs = lazy(() => import("@/pages/api-docs"));
const ContactDetail = lazy(() => import("@/pages/contact-detail"));
const Tasks = lazy(() => import("@/pages/Tasks"));
const InteractiveV2App = lazy(() => import("@/features/interactive-v2/pages/InteractiveV2App").then(m => ({ default: m.InteractiveV2App })));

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
      <Route path="/contact/:ghlContactId" component={ContactDetail} />
      <Route path="/tasks" component={Tasks} />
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
      <Route path="/debug-monitor" component={DebugMonitor} />
      <Route path="/test-sms" component={TestSms} />
      <Route path="/api-keys" component={ApiKeys} />
      <Route path="/api-test" component={ApiTest} />
      <Route path="/api-docs" component={ApiDocs} />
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
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  // DEBUG: Log routing information
  console.log('🔍 [ROUTING DEBUG] AppContent render:', {
    location,
    windowLocation: window.location.pathname,
    user: user ? `${user.id}:${user.username}` : 'null',
    isLoading
  });

  // Check if this is a public route
  // Only tokenized shared-analysis variants are public, not numeric meetingId routes
  // Simplified and more reliable public route check
  const isShareRoute = location.startsWith('/share/');
  const isInteractiveV2Route = location.startsWith('/interactive-v2/');
  const isTokenizedSharedAnalysis = location.startsWith('/shared-analysis/') && 
    (() => {
      const segments = location.split('/');
      if (segments.length >= 3) {
        const id = segments[2];
        // If it's not a pure number, it's a token (public)
        return !/^\d+$/.test(id);
      }
      return false;
    })();
  
  // DEBUG: Additional logging for V2 route detection
  if (location.includes('interactive-v2')) {
    console.log('🐛 [V2 FRONTEND DEBUG] V2 route detection:', {
      location,
      windowLocation: window.location.pathname,
      isInteractiveV2Route,
      locationStartsWithV2: location.startsWith('/interactive-v2/'),
      isShareRoute,
      isTokenizedSharedAnalysis
    });
  }
    
  const getIsPublicRoute = () => {
    return isShareRoute || isInteractiveV2Route || isTokenizedSharedAnalysis;
  };
  
  const isPublicRoute = getIsPublicRoute();

  // DEBUG: Log public route detection
  console.log('🔍 [ROUTING DEBUG] Route analysis:', {
    location,
    isShareRoute,
    isInteractiveV2Route,
    isTokenizedSharedAnalysis,
    isPublicRoute,
    routeDecision: isPublicRoute ? 'PUBLIC_ROUTES' : 'PROTECTED_ROUTES'
  });

  // For public routes, render without authentication checks
  if (isPublicRoute) {
    return (
      <div className="min-h-screen bg-surface">
        <main className="max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6">
          <Suspense fallback={<LoadingOverlay message="Loading..." />}>
            <Switch>
              {/* Public routes for shared analysis */}
              <Route path="/share/:token">
                {(params) => <SharedAnalysisPage token={params.token} />}
              </Route>
              <Route path="/share/typeform/:token">
                {(params) => <SharedAnalysisPage token={params.token} typeformMode={true} />}
              </Route>
              <Route path="/shared-analysis/:token/:meetingId">
                {(params) => <SharedAnalysisPage 
                  token={params.token} 
                  meetingId={params.meetingId ? parseInt(params.meetingId) : undefined} 
                />}
              </Route>
              <Route path="/shared-analysis/:token">
                {(params) => <SharedAnalysisPage token={params.token} />}
              </Route>
              {/* Interactive V2 Workflow Routes - Public Access */}
              <Route path="/interactive-v2/:token/step/:stepNumber" component={InteractiveV2App} />
              <Route path="/interactive-v2/:token/step/*" component={InteractiveV2App} />
              <Route path="/interactive-v2/:token" component={() => {
                const [, navigate] = useLocation();
                const params = useParams();
                // Redirect base route to step 1 using SPA navigation
                navigate(`/interactive-v2/${params.token}/step/1`, { replace: true });
                return null;
              }} />
              <Route path="/interactive-v2/*" component={() => (
                <div data-testid="v2-catchall">
                  <h1>V2 Catch-All Route</h1>
                  <p>Path: {window.location.pathname}</p>
                  <p>This route matched the V2 catch-all!</p>
                </div>
              )} />
              <Route component={NotFound} />
            </Switch>
          </Suspense>
        </main>
      </div>
    );
  }

  // For protected routes, use existing authentication logic
  return (
    <div className="min-h-screen bg-surface">
      {user && <Header />}
      <main className={`max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6 ${user ? 'py-8' : ''} ${isMobile && user ? 'pb-20' : ''}`}>
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <ProtectedRouter />
        </Suspense>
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
          <AppContent />
          <Toaster />
          <SessionErrorHandler />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
