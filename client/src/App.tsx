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
import { useLocation } from "wouter";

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
const TestSmartSelectors = lazy(() => import("@/pages/TestSmartSelectors"));
const AnalysisPrompts = lazy(() => import("@/pages/AnalysisPrompts").then(module => ({ default: module.AnalysisPrompts })));
const GeneralAnalysisForm = lazy(() => import("@/pages/GeneralAnalysisForm"));
const ShareableGeneralAnalysisForm = lazy(() => import("@/pages/ShareableGeneralAnalysisForm"));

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
      <Route path="/test-smart-selectors" component={TestSmartSelectors} />
      <Route path="/analysis-prompts" component={AnalysisPrompts} />
      <Route path="/general-analysis/submission/:submissionId">
        {(params) => <GeneralAnalysisForm submissionId={params.submissionId ? parseInt(params.submissionId) : undefined} />}
      </Route>
      <Route path="/general-analysis/:meetingId">
        {(params) => <GeneralAnalysisForm meetingId={params.meetingId ? parseInt(params.meetingId) : undefined} />}
      </Route>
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
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          <ProtectedRouter />
        </Suspense>
      </main>
      {user && isMobile && <MobileNav />}
    </div>
  );
}

// Public route wrapper that doesn't require authentication
function PublicRoute({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface">
      <main className="max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6">
        <Suspense fallback={<LoadingOverlay message="Loading..." />}>
          {children}
        </Suspense>
      </main>
    </div>
  );
}

function App() {
  const [location] = useLocation();
  
  // Check if this is a public route that doesn't need authentication
  const isPublicRoute = location.startsWith('/share/') || 
                       (location.startsWith('/shared-analysis/') && location.includes('/'));

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Switch>
          {/* Public routes - Outside of AuthProvider */}
          <Route path="/share/:token">
            {(params) => (
              <PublicRoute>
                <SharedAnalysisPage token={params.token} />
              </PublicRoute>
            )}
          </Route>
          <Route path="/share/typeform/:token">
            {(params) => (
              <PublicRoute>
                <SharedAnalysisPage token={params.token} typeformMode={true} />
              </PublicRoute>
            )}
          </Route>
          <Route path="/shared-analysis/:token/:meetingId">
            {(params) => (
              <PublicRoute>
                <SharedAnalysisPage 
                  token={params.token} 
                  meetingId={params.meetingId ? parseInt(params.meetingId) : undefined} 
                />
              </PublicRoute>
            )}
          </Route>
          <Route path="/shared-analysis/:token">
            {(params) => (
              <PublicRoute>
                <SharedAnalysisPage token={params.token} />
              </PublicRoute>
            )}
          </Route>
          <Route path="/share/general_form/:shareToken">
            {(params) => (
              <PublicRoute>
                <ShareableGeneralAnalysisForm />
              </PublicRoute>
            )}
          </Route>
          
          {/* All other routes require authentication */}
          <Route>
            <AuthProvider>
              <AppContent />
              <Toaster />
              <SessionErrorHandler />
            </AuthProvider>
          </Route>
        </Switch>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
