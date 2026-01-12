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

function App() {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initialize app
    const init = async () => {
      try {
        // Check if electronAPI is available
        if (window.electronAPI) {
          console.log('✓ Electron API loaded');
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
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Router>
    </>
  );
}

export default App;
