import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Warehouse, AlertTriangle, Package, TrendingDown } from 'lucide-react';

export default function InventoryList() {
  const [inventory, setInventory] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [expiring, setExpiring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    loadInventory();
    loadLowStock();
    loadExpiring();
  }, []);

  const loadInventory = async () => {
    try {
      const data = await window.electronAPI.inventory.getAll();
      setInventory(data || []);
    } catch (error) {
      console.error('Failed to load inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadLowStock = async () => {
    try {
      const data = await window.electronAPI.inventory.getLowStock();
      setLowStock(data || []);
    } catch (error) {
      console.error('Failed to load low stock:', error);
    }
  };

  const loadExpiring = async () => {
    try {
      const data = await window.electronAPI.inventory.getExpiring(30);
      setExpiring(data || []);
    } catch (error) {
      console.error('Failed to load expiring items:', error);
    }
  };

  const tabs = [
    { id: 'all', label: 'All Stock', icon: Warehouse, count: inventory.length },
    { id: 'low', label: 'Low Stock', icon: TrendingDown, count: lowStock.length },
    { id: 'expiring', label: 'Expiring Soon', icon: AlertTriangle, count: expiring.length }
  ];

  const currentData = activeTab === 'all' ? inventory : activeTab === 'low' ? lowStock : expiring;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">Inventory Management</h1>
        <p className="text-slate-500 dark:text-dark-400">Track stock levels and manage inventory</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 px-8 py-3.5 rounded-xl transition-all duration-300 ${
                activeTab === tab.id
                  ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30'
                  : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-dark-300 hover:bg-slate-50 dark:hover:bg-white/10 hover:border-primary-500/50'
              }`}
            >
              <Icon size={20} className={activeTab === tab.id ? 'text-white' : 'text-slate-400 dark:text-dark-400'} />
              <span className="font-bold tracking-tight">{tab.label}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-primary-500/10 text-primary-600'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inventory Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : currentData.length === 0 ? (
          <div className="text-center py-12">
            <Package size={48} className="mx-auto text-dark-600 mb-4" />
            <p className="text-dark-400">No items found</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="table">
              <thead>
                <tr>
                  <th>Product Code</th>
                  <th>Product Name</th>
                  {(activeTab === 'all' || activeTab === 'low') && <th>Batch No</th>}
                  {(activeTab === 'all' || activeTab === 'low') && <th>Expiry Date</th>}
                  <th>Quantity</th>
                  {activeTab === 'low' && <th>Reorder Level</th>}
                  {activeTab === 'expiring' && <th>Days to Expiry</th>}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {currentData.map((item, index) => {
                  const isLowStock = activeTab === 'low' || (item.total_stock && item.total_stock < item.reorder_level);
                  const daysToExpiry = item.expiry_date ? Math.ceil((new Date(item.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) : null;
                  
                  return (
                    <tr key={index} className="hover:bg-slate-50/50 dark:hover:bg-white/5 transition-colors">
                      <td className="font-mono text-slate-500 dark:text-dark-400 text-xs font-bold">{item.product_code || item.code}</td>
                      <td className="font-bold text-slate-800 dark:text-white">{item.product_name || item.name}</td>
                      {(activeTab === 'all' || activeTab === 'low') && <td className="text-slate-500 dark:text-dark-300 font-mono text-xs">{item.batch_no || '-'}</td>}
                      {(activeTab === 'all' || activeTab === 'low') && <td className="text-slate-500 dark:text-dark-300">{item.expiry_date || '-'}</td>}
                      <td className="font-black text-slate-900 dark:text-white">{item.quantity}</td>
                      {activeTab === 'low' && <td>{item.reorder_level}</td>}
                      {activeTab === 'expiring' && <td>{daysToExpiry} days</td>}
                      <td>
                        {activeTab === 'expiring' ? (
                          <span className={`badge ${daysToExpiry < 15 ? 'badge-danger' : 'badge-warning'}`}>
                            {daysToExpiry < 15 ? 'Critical' : 'Warning'}
                          </span>
                        ) : isLowStock ? (
                          <span className="badge badge-warning">Low Stock</span>
                        ) : (
                          <span className="badge badge-success">In Stock</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}
