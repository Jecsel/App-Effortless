import { Link, useLocation } from "wouter";
import { ChartScatter, User, LogOut, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { getNavigationItems, NavItem } from "@/config/navigation";
import DatabaseEnvBadge from "@/components/database-env-badge";

export default function Header() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  
  // Get navigation items based on user role
  const navigationItems = user ? getNavigationItems(user.role) : [];
  const desktopNavItems = navigationItems.filter(item => !item.mobileOnly);

  const isActive = (path: string) => {
    if (path === "/" && location === "/") return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  const isGroupActive = (item: NavItem) => {
    if (item.children) {
      return item.children.some(child => isActive(child.path));
    }
    return isActive(item.path);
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
              {desktopNavItems.map((item) => {
                if (item.children) {
                  // Render dropdown for grouped items
                  return (
                    <DropdownMenu key={item.path}>
                      <DropdownMenuTrigger asChild>
                        <Button 
                          variant="ghost" 
                          className={`${isGroupActive(item) ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4 px-0 h-16 flex items-center gap-1`}
                        >
                          {item.label}
                          <ChevronDown className="h-3 w-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {item.children.map((child) => (
                          <DropdownMenuItem key={child.path} asChild>
                            <Link 
                              href={child.path}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              {child.icon && <child.icon className="h-4 w-4" />}
                              {child.label}
                            </Link>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  );
                } else {
                  // Render regular link
                  return (
                    <Link 
                      key={item.path}
                      href={item.path} 
                      className={`${isActive(item.path) || (item.path === '/' && isActive('/dashboard')) ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4 h-16 flex items-center`}
                    >
                      {item.label}
                    </Link>
                  );
                }
              })}
            </nav>
          </div>
          <div className="flex items-center space-x-4">
            <DatabaseEnvBadge />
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
