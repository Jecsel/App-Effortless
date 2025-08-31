import { BarChart3, Calendar, Users, RefreshCw, Bug, Settings, FileBarChart2, PieChart, UserCheck, Database, Home, Mail, FileText, Key, TestTube, Book, Server } from "lucide-react";

export interface NavItem {
  path: string;
  label: string;
  icon?: any;
  desktopOnly?: boolean;
  mobileOnly?: boolean;
  children?: NavItem[];
}

export const navigationConfig: Record<string, NavItem[]> = {
  admin: [
    { path: "/", label: "Dashboard", icon: BarChart3 },
    { path: "/meetings", label: "Meetings", icon: Calendar },
    { path: "/customers", label: "Customers", icon: Users },
    { path: "/analytics", label: "Analytics", icon: PieChart, desktopOnly: true },
    { path: "/auto-match", label: "Auto-Match", icon: UserCheck, desktopOnly: true },
    { path: "/opportunity-mapping", label: "Opportunity Mapping", icon: FileBarChart2, desktopOnly: true },
    { path: "/sync-management", label: "Sync Management", icon: RefreshCw },
    { path: "/sync-timeline", label: "Sync Timeline", icon: RefreshCw },
    { path: "/transcript-manager", label: "Transcript Manager", icon: FileText },
    { path: "/cache-management", label: "Cache Management", icon: Database, desktopOnly: true },
    { path: "/meeting-debug", label: "Meeting Debug", icon: Bug },
    { path: "/tradieva-test-hub", label: "TradieVA Test Hub", icon: Home, desktopOnly: true },
    { path: "/field-version-demo", label: "Field Version Demo", icon: Bug, desktopOnly: true },
    { path: "/email-management", label: "Email Management", icon: Mail, desktopOnly: true },
    { path: "/test-sms", label: "Test SMS", icon: Mail, desktopOnly: true },
    { 
      path: "/api", 
      label: "API Management", 
      icon: Server, 
      desktopOnly: true,
      children: [
        { path: "/api-keys", label: "API Keys", icon: Key },
        { path: "/api-test", label: "API Testing", icon: TestTube },
        { path: "/api-docs", label: "Documentation", icon: Book }
      ]
    },
    { path: "/setup", label: "Setup", icon: Settings },
    { path: "/account", label: "Account", icon: Users, desktopOnly: true },
  ],
  manager: [
    { path: "/", label: "Dashboard", icon: BarChart3 },
    { path: "/meetings", label: "Meetings", icon: Calendar },
    { path: "/customers", label: "Contacts", icon: Users }, // Note: renamed to "Contacts" for managers
    { path: "/email-management", label: "Email Management", icon: Mail, desktopOnly: true },
  ]
};

export function getNavigationItems(role: string): NavItem[] {
  return navigationConfig[role] || navigationConfig.manager;
}

export function canAccessRoute(path: string, role: string): boolean {
  const allowedRoutes = getNavigationItems(role);
  
  // Check exact match or if path starts with an allowed route
  return allowedRoutes.some(route => {
    if (route.path === "/" && (path === "/" || path === "/dashboard")) return true;
    if (route.path !== "/" && path.startsWith(route.path)) return true;
    return false;
  });
}