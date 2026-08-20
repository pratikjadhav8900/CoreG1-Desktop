import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  ShoppingBag,
  Users,
  Warehouse,
  FileText,
  Settings as SettingsIcon,
  Menu,
  Minus,
  CreditCard,
  Wallet,
  ChevronRight
} from 'lucide-react';
import { useState, useEffect } from 'react';
import useKeyboardShortcuts from '../hooks/useKeyboardShortcuts';
import useTheme from '../hooks/useTheme';
import SetupWizard from './SetupWizard';

const menuItems = [
  { path: '/',              icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/products',      icon: Package,         label: 'Products' },
  { path: '/sales',         icon: ShoppingCart,    label: 'Sales' },
  { path: '/credit-sales',  icon: CreditCard,      label: 'Credit Sales' },
  { path: '/purchases',     icon: ShoppingBag,     label: 'Purchases' },
  { path: '/customers',     icon: Users,           label: 'Customers' },
  { path: '/inventory',     icon: Warehouse,       label: 'Inventory' },
  { path: '/expenses',      icon: Wallet,          label: 'Expenses' },
  { path: '/reports',       icon: FileText,        label: 'Reports' },
  { path: '/settings',      icon: SettingsIcon,    label: 'Settings' },
];

export default function Layout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 1024);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [showSetup, setShowSetup] = useState(false);
  useTheme();

  const [user, setUser] = useState({
    name: 'Administrator',
    email: 'admin@coreg1.com',
    avatar: null
  });

  const checkSetup = async () => {
    try {
      const required = await window.electronAPI.users.isSetupRequired();
      if (required) {
        setShowSetup(true);
      } else {
        fetchProfile();
      }
    } catch (error) {
      console.error('Failed to check setup status:', error);
    }
  };

  const fetchProfile = async () => {
    try {
      const profile = await window.electronAPI.users.getProfile();
      if (profile) {
        setUser({
          name:   profile.full_name || 'Administrator',
          email:  profile.email    || 'admin@coreg1.com',
          avatar: profile.profile_picture
        });
      }
    } catch (error) {
      console.error('Failed to load profile for header:', error);
    }
  };

  useEffect(() => {
    checkSetup();
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      setSidebarOpen(!mobile);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSetupComplete = () => {
    setShowSetup(false);
    fetchProfile();
    alert('Setup complete! Welcome to CoreG1.');
  };

  useKeyboardShortcuts();

  return (
    <div className="flex h-screen bg-slate-100 dark:bg-dark-950 overflow-hidden">

      {/* Mobile backdrop */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
        />
      )}

      {/* ── Sidebar ──────────────────────────────────────────── */}
      <aside
        className={`w-64 flex-shrink-0 flex flex-col fixed h-full z-40 transition-transform duration-200
          bg-dark-900 border-r border-white/[0.06]
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo */}
        <div className="h-14 flex items-center px-5 border-b border-white/[0.06] flex-shrink-0">
          <div>
            <span className="text-lg font-bold text-white tracking-tight">CoreG1</span>
            <span className="ml-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">ERP</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto custom-scrollbar py-3 px-2">
          <ul className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path ||
                (item.path !== '/' && location.pathname.startsWith(item.path));

              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-150 group ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Icon
                      size={18}
                      className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}
                    />
                    <span className="flex-1">{item.label}</span>
                    {isActive && <ChevronRight size={14} className="opacity-70" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Sidebar footer */}
        <div className="px-4 py-3 border-t border-white/[0.06] flex-shrink-0">
          <p className="text-xs text-slate-400">CoreG1 Enterprise v1.0.0</p>
          <p className="text-xs text-slate-500">© 2025 All Rights Reserved</p>
        </div>
      </aside>

      {/* ── Main Content ─────────────────────────────────────── */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${sidebarOpen && !isMobile ? 'ml-64' : 'ml-0'}`}>

        {/* Setup wizard overlay */}
        {showSetup && <SetupWizard onComplete={handleSetupComplete} />}

        {/* ── Top header ─────────────────────────────────────── */}
        <header className="h-14 flex-shrink-0 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-10
          bg-white dark:bg-dark-800 border-b border-slate-200 dark:border-white/[0.08]">

          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-dark-700 transition-colors"
            title="Toggle sidebar"
          >
            {sidebarOpen ? <Minus size={20} /> : <Menu size={20} />}
          </button>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{user.name}</p>
              <p className="text-xs text-slate-400 dark:text-slate-400">{user.email}</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-bold overflow-hidden flex-shrink-0">
              {user.avatar ? (
                <img src={`file://${user.avatar}`} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span>{user.name.charAt(0).toUpperCase()}</span>
              )}
            </div>
          </div>
        </header>

        {/* ── Page content ───────────────────────────────────── */}
        <main className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
