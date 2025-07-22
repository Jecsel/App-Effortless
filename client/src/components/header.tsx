import { Link, useLocation } from "wouter";
import { ChartScatter } from "lucide-react";

export default function Header() {
  const [location] = useLocation();

  const isActive = (path: string) => {
    if (path === "/" && location === "/") return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  return (
    <header className="bg-white shadow-material-1 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded flex items-center justify-center">
                <ChartScatter className="text-white w-4 h-4" />
              </div>
              <h1 className="text-xl font-medium text-gray-900">ZoomScript ChartScatter</h1>
            </div>
            <nav className="hidden md:flex space-x-8">
              <Link href="/">
                <a className={`${isActive('/') || isActive('/dashboard') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                  Dashboard
                </a>
              </Link>
              <Link href="/meetings">
                <a className={`${isActive('/meetings') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                  Meetings
                </a>
              </Link>
              <Link href="/analytics">
                <a className={`${isActive('/analytics') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                  ChartScatter
                </a>
              </Link>
              <Link href="/setup">
                <a className={`${isActive('/setup') ? 'text-primary font-medium border-b-2 border-primary' : 'text-gray-700 hover:text-primary transition-colors'} pb-4`}>
                  Setup
                </a>
              </Link>
            </nav>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium text-gray-700">JS</span>
              </div>
              <span className="text-sm text-gray-700 hidden sm:block">Sales User</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
