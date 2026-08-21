import { MemoryRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from './components/Layout';
import ShortcutHelp from './components/ShortcutHelp';
import Dashboard from './pages/Dashboard';
import ProductList from './pages/ProductList';
import ProductForm from './pages/ProductForm';
import SalesBilling from './pages/SalesBilling';
import SalesList from './pages/SalesList';
import PurchaseList from './pages/PurchaseList';
import PurchaseForm from './pages/PurchaseForm';
import CustomerList from './pages/CustomerList';
import CustomerForm from './pages/CustomerForm';
import InventoryList from './pages/InventoryList';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import CreditSales from './pages/CreditSales';
import ExpenseList from './pages/ExpenseList';
import ExpenseForm from './pages/ExpenseForm';
import { Shield, Copy, CheckCircle, AlertTriangle, Key } from 'lucide-react';

function LicenseBlockModal() {
  const [hardwareId, setHardwareId] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const loadHWID = async () => {
      try {
        const rawHwid = await window.electronAPI.license.getRawHardwareID();
        setHardwareId(rawHwid || 'N/A');
      } catch (e) {
        setHardwareId('Error loading');
      }
    };
    loadHWID();
  }, []);

  const copyHardwareId = () => {
    navigator.clipboard.writeText(hardwareId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleActivate = async () => {
    if (!licenseKey.trim()) return;
    setActivating(true);
    setError('');
    try {
      const result = await window.electronAPI.license.activate(licenseKey.trim());
      if (result.success) {
        window.location.reload();
      } else {
        setError(result.message || 'Invalid license key');
      }
    } catch (e) {
      setError('Activation failed. Please try again.');
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-dark-900">
      <div className="absolute inset-0 bg-gradient-to-br from-dark-900 via-dark-800 to-dark-900" />
      <div className="relative w-full max-w-lg mx-4 bg-dark-800 rounded-3xl border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-orange-600 px-8 py-6 text-center">
          <AlertTriangle size={48} className="mx-auto mb-3 text-white" />
          <h1 className="text-2xl font-black text-white">Trial Expired</h1>
          <p className="text-white/80 text-sm mt-1">Your 30-day free trial has ended</p>
        </div>

        <div className="p-8 space-y-6">
          {/* Message */}
          <p className="text-dark-300 text-sm text-center">
            Please purchase a license key to continue using CoreG1 Desktop.
            Send your Hardware ID to support to get your license key.
          </p>

          {/* Hardware ID */}
          <div>
            <label className="block text-[10px] font-bold text-dark-400 uppercase tracking-widest mb-2">
              Hardware ID
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={hardwareId}
                className="flex-1 px-4 py-3 rounded-xl bg-dark-700 border border-dark-600 text-white font-mono text-sm"
              />
              <button
                onClick={copyHardwareId}
                className="px-4 py-3 rounded-xl bg-dark-700 border border-dark-600 hover:bg-dark-600 text-dark-300 hover:text-white transition-colors"
                title="Copy Hardware ID"
              >
                {copied ? <CheckCircle size={20} className="text-emerald-400" /> : <Copy size={20} />}
              </button>
            </div>
            <p className="text-[10px] text-dark-500 mt-1.5">Send this ID to support to get your license key.</p>
          </div>

          {/* License Key Input */}
          <div>
            <label className="block text-[10px] font-bold text-dark-400 uppercase tracking-widest mb-2">
              Enter License Key
            </label>
            <input
              type="text"
              placeholder="COREG1-XXXX-XXXX-XXXX-XXXX"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleActivate()}
              className="w-full px-4 py-3 rounded-xl bg-dark-700 border border-dark-600 text-white font-mono text-sm placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
              {error}
            </div>
          )}

          {/* Activate Button */}
          <button
            onClick={handleActivate}
            disabled={activating || !licenseKey.trim()}
            className="w-full px-6 py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 shadow-lg shadow-primary-600/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Key size={18} />
            {activating ? 'Activating...' : 'Activate License'}
          </button>
        </div>

        {/* Footer */}
        <div className="px-8 py-4 bg-dark-700/50 border-t border-white/5 text-center">
          <p className="text-[10px] text-dark-500">CoreG1 Desktop v1.0.0 • © 2025 All Rights Reserved</p>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [licenseBlocked, setLicenseBlocked] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        if (window.electronAPI) {
          console.log('✓ Electron API loaded');
          // Check license status
          const status = await window.electronAPI.license.check();
          if (!status.licensed) {
            setLicenseBlocked(true);
          }
        }
        setIsLoading(false);
      } catch (error) {
        console.error('Failed to initialize app:', error);
        setIsLoading(false);
      }
    };
    init();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-dark-900">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-dark-300 text-lg">Loading CoreG1...</p>
        </div>
      </div>
    );
  }

  if (licenseBlocked) {
    return <LicenseBlockModal />;
  }

  return (
    <>
      <ShortcutHelp />
      <Router>
        <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          
          {/* Products */}
          <Route path="products" element={<ProductList />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/edit/:id" element={<ProductForm />} />
          
          {/* Sales */}
          <Route path="sales" element={<SalesList />} />
          <Route path="sales/new" element={<SalesBilling />} />
          <Route path="sales/view/:id" element={<SalesBilling />} />
          <Route path="sales/edit/:id" element={<SalesBilling />} />
          <Route path="credit-sales" element={<CreditSales />} />
          
          {/* Purchases */}
          <Route path="purchases" element={<PurchaseList />} />
          <Route path="purchases/new" element={<PurchaseForm />} />
          <Route path="purchases/edit/:id" element={<PurchaseForm />} />
          
          {/* Customers */}
          <Route path="customers" element={<CustomerList />} />
          <Route path="customers/new" element={<CustomerForm />} />
          <Route path="customers/edit/:id" element={<CustomerForm />} />
          
          {/* Inventory */}
          <Route path="inventory" element={<InventoryList />} />
          
          {/* Reports */}
          <Route path="reports" element={<Reports />} />
          
          {/* Settings */}
          <Route path="settings" element={<Settings />} />

          {/* Expenses */}
          <Route path="expenses" element={<ExpenseList />} />
          <Route path="expenses/new" element={<ExpenseForm />} />
          <Route path="expenses/edit/:id" element={<ExpenseForm />} />
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Router>
    </>
  );
}

export default App;

