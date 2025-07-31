import { Link, useLocation } from "wouter";
import { ChartScatter, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";

export default function Header() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const isActive = (path: string) => {
    if (path === "/" && location === "/") return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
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
              <Link href="/" className={`${isActive('/') || isActive('/dashboard') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Dashboard
              </Link>
              <Link href="/meetings" className={`${isActive('/meetings') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Meetings
              </Link>
              <Link href="/customers" className={`${isActive('/customers') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Customers
              </Link>
              <Link href="/auto-match" className={`${isActive('/auto-match') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Auto-Match
              </Link>
              <Link href="/opportunity-mapping" className={`${isActive('/opportunity-mapping') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Opportunity Mapping
              </Link>
              <Link href="/sync-management" className={`${isActive('/sync-management') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Sync Management
              </Link>
              <Link href="/cache-management" className={`${isActive('/cache-management') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Cache Management
              </Link>
              <Link href="/meeting-debug" className={`${isActive('/meeting-debug') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Meeting Debug
              </Link>
              <Link href="/analytics" className={`${isActive('/analytics') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Analytics
              </Link>
              <Link href="/tradieva-test-hub" className={`${isActive('/tradieva-test-hub') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                TradieVA Test Hub
              </Link>
              <Link href="/setup" className={`${isActive('/setup') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Setup
              </Link>
              <Link href="/account" className={`${isActive('/account') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                Account
              </Link>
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
