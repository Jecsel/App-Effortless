import { Link, useLocation } from "wouter";
import { BarChart3, Calendar, PieChart, Settings } from "lucide-react";

export default function MobileNav() {
  const [location] = useLocation();

  const isActive = (path: string) => {
    if (path === "/" && (location === "/" || location === "/dashboard")) return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
      <div className="grid grid-cols-4 gap-1">
        <Link href="/">
          <a className={`flex flex-col items-center py-2 px-1 ${isActive('/') ? 'text-primary' : 'text-gray-600'}`}>
            <BarChart3 className="w-5 h-5" />
            <span className="text-xs mt-1">Dashboard</span>
          </a>
        </Link>
        <Link href="/meetings">
          <a className={`flex flex-col items-center py-2 px-1 ${isActive('/meetings') ? 'text-primary' : 'text-gray-600'}`}>
            <Calendar className="w-5 h-5" />
            <span className="text-xs mt-1">Meetings</span>
          </a>
        </Link>
        <Link href="/analytics">
          <a className={`flex flex-col items-center py-2 px-1 ${isActive('/analytics') ? 'text-primary' : 'text-gray-600'}`}>
            <PieChart className="w-5 h-5" />
            <span className="text-xs mt-1">Analytics</span>
          </a>
        </Link>
        <Link href="/setup">
          <a className={`flex flex-col items-center py-2 px-1 ${isActive('/setup') ? 'text-primary' : 'text-gray-600'}`}>
            <Settings className="w-5 h-5" />
            <span className="text-xs mt-1">Setup</span>
          </a>
        </Link>
      </div>
    </div>
  );
}
