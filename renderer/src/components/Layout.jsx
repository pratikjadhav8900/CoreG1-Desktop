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
  Sun,
  Moon,
  CreditCard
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
  { path: '/reports', icon: FileText, label: 'Reports' },
  { path: '/settings', icon: SettingsIcon, label: 'Settings' },
];

import { useEffect } from 'react';
import SetupWizard from './SetupWizard';

export default function Layout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSetup, setShowSetup] = useState(false);
  const { theme, toggleTheme } = useTheme();
  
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
      {/* Sidebar */}
      <motion.aside
        initial={{ x: -300 }}
        animate={{ x: sidebarOpen ? 0 : -300 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="w-64 glass border-r border-gray-200 dark:border-white/10 flex flex-col fixed h-full z-20"
      >
        {/* Logo */}
        <div className="p-6 border-b border-gray-200 dark:border-white/10">
          <h1 className="text-2xl font-bold text-gradient">CoreG1</h1>
          <p className="text-gray-600 dark:text-dark-400 text-sm mt-1">Modern Management</p>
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
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                      isActive
                        ? 'bg-gradient-to-r from-primary-600 to-primary-700 text-white shadow-lg shadow-primary-500/30'
                        : 'text-gray-600 dark:text-dark-300 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={20} />
                    <span className="font-medium">{item.label}</span>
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
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-0'}`}>
        
        {/* Setup Wizard Overlay */}
        {showSetup && <SetupWizard onComplete={handleSetupComplete} />}

        {/* Header */}
        <header className="glass border-b border-gray-200 dark:border-white/10 px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-700 dark:text-white"
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          <div className="flex items-center gap-4">
            <button
                onClick={toggleTheme}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-700 dark:text-white"
                title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            >
                {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            </button>
            <div className="text-right">
              <p className="text-sm font-medium text-gray-900 dark:text-dark-100">{user.name}</p>
              <p className="text-xs text-gray-600 dark:text-dark-400">{user.email}</p>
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
