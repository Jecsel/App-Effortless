import { Link, useLocation } from "wouter";
import { ChartScatter, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { getNavigationItems } from "@/config/navigation";
import { useQueryPrefetch } from "@/hooks/use-query-prefetch";

export default function Header() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { prefetchMeetings, prefetchDashboard, prefetchAnalytics, prefetchContacts } = useQueryPrefetch();
  
  // Get navigation items based on user role
  const navigationItems = user ? getNavigationItems(user.role) : [];
  const desktopNavItems = navigationItems.filter(item => !item.mobileOnly);

  const isActive = (path: string) => {
    if (path === "/" && location === "/") return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  // Prefetch data when hovering over navigation links
  const handleNavHover = (path: string) => {
    switch(path) {
      case '/':
      case '/dashboard':
        prefetchDashboard();
        break;
      case '/meetings':
        prefetchMeetings();
        break;
      case '/analytics':
        prefetchAnalytics();
        break;
      case '/customers':
        prefetchContacts();
        break;
    }
  };

  return (
    <header className="bg-white shadow-material-1 sticky top-0 z-50">
      <div className="max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded flex items-center justify-center">
                <ChartScatter className="text-white w-4 h-4" />
              </div>
              <h1 className="text-xl font-medium text-gray-900">SalesCall Analytics</h1>
            </div>
            <nav className="hidden md:flex space-x-8">
              {desktopNavItems.map((item) => (
                <Link 
                  key={item.path}
                  href={item.path} 
                  className={`${isActive(item.path) || (item.path === '/' && isActive('/dashboard')) ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}
                  onMouseEnter={() => handleNavHover(item.path)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center space-x-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                    <User className="text-white w-4 h-4" />
                  </div>
                  <span className="text-sm text-gray-700 hidden sm:block">{user?.username}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={logout}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
