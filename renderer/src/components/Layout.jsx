import { Outlet, Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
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
  X,
  CreditCard,
  Wallet
} from 'lucide-react';
import { useState } from 'react';
import useKeyboardShortcuts from '../hooks/useKeyboardShortcuts';
import useTheme from '../hooks/useTheme';

const menuItems = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/products', icon: Package, label: 'Products' },
  { path: '/sales', icon: ShoppingCart, label: 'Sales' },
  { path: '/credit-sales', icon: CreditCard, label: 'Credit Sales' },
  { path: '/purchases', icon: ShoppingBag, label: 'Purchases' },
  { path: '/customers', icon: Users, label: 'Customers' },
  { path: '/inventory', icon: Warehouse, label: 'Inventory' },
  { path: '/expenses', icon: Wallet, label: 'Expenses' },
  { path: '/reports', icon: FileText, label: 'Reports' },
  { path: '/settings', icon: SettingsIcon, label: 'Settings' },
];

import { useEffect } from 'react';
import SetupWizard from './SetupWizard';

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
            fetchProfile(); // Load profile only if setup not required (or after)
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
                name: profile.full_name || 'Administrator',
                email: profile.email || 'admin@coreg1.com',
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
      if (mobile) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSetupComplete = () => {
    setShowSetup(false);
    fetchProfile(); // Refresh header data
    alert('Setup complete! Welcome to CoreG1.');
  };
  
  // Initialize keyboard shortcuts (must be inside Router)
  useKeyboardShortcuts();

  return (
    <div className="flex h-screen bg-transparent dark:bg-dark-900 overflow-hidden transition-colors duration-300">
      {/* Sidebar Backdrop for Mobile */}
      {isMobile && sidebarOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <motion.aside
        initial={{ x: -300 }}
        animate={{ x: sidebarOpen ? 0 : -300 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className={`w-72 glass border-r border-slate-200 dark:border-white/10 flex flex-col fixed h-full z-40 shadow-2xl transition-transform duration-300 ${
          !sidebarOpen && !isMobile ? 'translate-x-[-100%]' : ''
        }`}
      >
        {/* Logo */}
        <div className="p-8 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-transparent">
          <h1 className="text-3xl font-black text-gradient tracking-tighter">CoreG1</h1>
          <p className="text-slate-500 dark:text-dark-400 text-[10px] uppercase font-bold tracking-[0.2em] mt-2">Modern Management</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 custom-scrollbar overflow-y-auto">
          <ul className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || 
                             (item.path !== '/' && location.pathname.startsWith(item.path));
              
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-300 group ${
                      isActive
                        ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/25'
                        : 'text-slate-600 dark:text-dark-300 hover:bg-slate-100/80 dark:hover:bg-white/5 hover:text-primary-700 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={20} className={`transition-transform duration-300 group-hover:scale-110 ${isActive ? 'text-white' : 'text-slate-500 dark:text-dark-400 group-hover:text-primary-600'}`} />
                    <span className="font-bold tracking-tight">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-white/10">
          <div className="text-xs text-gray-600 dark:text-dark-400 text-center">
            <p>CoreG1 Desktop v1.0.0</p>
            <p className="mt-1">© 2025 All Rights Reserved</p>
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarOpen && !isMobile ? 'ml-72' : 'ml-0'}`}>
        
        {/* Setup Wizard Overlay */}
        {showSetup && <SetupWizard onComplete={handleSetupComplete} />}

        {/* Header */}
        <header className="glass border-b border-slate-200 dark:border-white/10 px-4 sm:px-8 py-5 flex items-center justify-between sticky top-0 z-10">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2.5 rounded-xl bg-white dark:bg-dark-800 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-dark-700 transition-all text-slate-600 dark:text-white shadow-sm"
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-900 dark:text-dark-100">{user.name}</p>
              <p className="text-[10px] font-bold text-slate-400 dark:text-dark-400 tracking-wider">{user.email}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-primary-600 to-cyan-600 flex items-center justify-center text-white font-bold overflow-hidden border border-white/20">
              {user.avatar ? (
                <img src={`file://${user.avatar}`} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span>{user.name.charAt(0).toUpperCase()}</span>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto custom-scrollbar p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
