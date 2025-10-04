import { BarChart3, Calendar, Users, RefreshCw, Bug, Settings, FileBarChart2, PieChart, UserCheck, Database, Home, Mail, FileText, Key, TestTube, Book, Server, LineChart, FolderOpen, Wrench, CheckSquare, MessageSquare } from "lucide-react";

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
    { path: "/tasks", label: "Tasks", icon: CheckSquare },
    { path: "/customers", label: "Customers", icon: Users },
    { 
      path: "/analytics-group", 
      label: "Analytics & Insights", 
      icon: LineChart, 
      desktopOnly: true,
      children: [
        { path: "/analytics", label: "Analytics", icon: PieChart },
        { path: "/auto-match", label: "Auto-Match", icon: UserCheck },
        { path: "/opportunity-mapping", label: "Opportunity Mapping", icon: FileBarChart2 }
      ]
    },
    { 
      path: "/data-group", 
      label: "Data Management", 
      icon: FolderOpen, 
      desktopOnly: true,
      children: [
        { path: "/sync-management", label: "Sync Management", icon: RefreshCw },
        { path: "/sync-timeline", label: "Sync Timeline", icon: RefreshCw },
        { path: "/transcript-manager", label: "Transcript Manager", icon: FileText },
        { path: "/cache-management", label: "Cache Management", icon: Database }
      ]
    },
    { 
      path: "/dev-group", 
      label: "Development Tools", 
      icon: Wrench, 
      desktopOnly: true,
      children: [
        { path: "/meeting-debug", label: "Meeting Debug", icon: Bug },
        { path: "/tradieva-test-hub", label: "TradieVA Test Hub", icon: Home },
        { path: "/field-version-demo", label: "Field Version Demo", icon: Bug },
        { path: "/analysis-prompts", label: "Analysis Prompts", icon: MessageSquare },
        { path: "/general-analysis", label: "General Analysis", icon: FileBarChart2 },
        { path: "/email-management", label: "Email Management", icon: Mail },
        { path: "/test-sms", label: "Test SMS", icon: Mail }
      ]
    },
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
    { path: "/tasks", label: "Tasks", icon: CheckSquare },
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
    
    // Check children routes if this is a grouped item
    if (route.children) {
      return route.children.some(child => {
        if (child.path === "/" && (path === "/" || path === "/dashboard")) return true;
        if (child.path !== "/" && path.startsWith(child.path)) return true;
        return false;
      });
    }
    
    return false;
  });
}