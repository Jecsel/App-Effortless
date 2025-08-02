import { Link, useLocation } from "wouter";
import { BarChart3, Calendar, PieChart, Settings, Users, RefreshCw, Bug } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getNavigationItems } from "@/config/navigation";

export default function MobileNav() {
  const [location] = useLocation();
  const { user } = useAuth();
  
  // Get navigation items based on user role
  const navigationItems = user ? getNavigationItems(user.role) : [];
  const mobileNavItems = navigationItems.filter(item => !item.desktopOnly);

  const isActive = (path: string) => {
    if (path === "/" && (location === "/" || location === "/dashboard")) return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  // Calculate grid columns based on number of items
  const gridColsClass = mobileNavItems.length === 3 ? 'grid-cols-3' : 
                       mobileNavItems.length === 4 ? 'grid-cols-4' : 
                       mobileNavItems.length === 5 ? 'grid-cols-5' : 'grid-cols-6';

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
      <div className={`grid ${gridColsClass} gap-1`}>
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link 
              key={item.path}
              href={item.path} 
              className={`flex flex-col items-center py-2 px-1 ${isActive(item.path) ? 'text-primary' : 'text-gray-600'}`}
            >
              {Icon && <Icon className="w-5 h-5" />}
              <span className="text-xs mt-1">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
