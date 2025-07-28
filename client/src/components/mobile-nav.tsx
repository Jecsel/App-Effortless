import { Link, useLocation } from "wouter";
import { BarChart3, Calendar, PieChart, Settings, Users, RefreshCw } from "lucide-react";

export default function MobileNav() {
  const [location] = useLocation();

  const isActive = (path: string) => {
    if (path === "/" && (location === "/" || location === "/dashboard")) return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
      <div className="grid grid-cols-6 gap-1">
        <Link href="/" className={`flex flex-col items-center py-2 px-1 ${isActive('/') ? 'text-primary' : 'text-gray-600'}`}>
          <BarChart3 className="w-5 h-5" />
          <span className="text-xs mt-1">Dashboard</span>
        </Link>
        <Link href="/meetings" className={`flex flex-col items-center py-2 px-1 ${isActive('/meetings') ? 'text-primary' : 'text-gray-600'}`}>
          <Calendar className="w-5 h-5" />
          <span className="text-xs mt-1">Meetings</span>
        </Link>
        <Link href="/customers" className={`flex flex-col items-center py-2 px-1 ${isActive('/customers') ? 'text-primary' : 'text-gray-600'}`}>
          <Users className="w-5 h-5" />
          <span className="text-xs mt-1">Customers</span>
        </Link>
        <Link href="/sync-management" className={`flex flex-col items-center py-2 px-1 ${isActive('/sync-management') ? 'text-primary' : 'text-gray-600'}`}>
          <RefreshCw className="w-5 h-5" />
          <span className="text-xs mt-1">Sync</span>
        </Link>
        <Link href="/tradieva-test-hub" className={`flex flex-col items-center py-2 px-1 ${isActive('/tradieva-test-hub') ? 'text-primary' : 'text-gray-600'}`}>
          <PieChart className="w-5 h-5" />
          <span className="text-xs mt-1">TradieVA</span>
        </Link>
        <Link href="/setup" className={`flex flex-col items-center py-2 px-1 ${isActive('/setup') ? 'text-primary' : 'text-gray-600'}`}>
          <Settings className="w-5 h-5" />
          <span className="text-xs mt-1">Setup</span>
        </Link>
      </div>
    </div>
  );
}
