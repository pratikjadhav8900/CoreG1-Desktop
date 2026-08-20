import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Warehouse, AlertTriangle, Package, TrendingDown, Search } from 'lucide-react';

export default function InventoryList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const [searchTerm, setSearchTerm] = useState(initialSearch);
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
    { id: 'all', label: 'All Batches', icon: Warehouse, count: inventory.length },
    { id: 'low', label: 'Low Stock Alert', icon: TrendingDown, count: lowStock.length },
    { id: 'expiring', label: 'Expiry Watch', icon: AlertTriangle, count: expiring.length }
  ];

  const rawData = activeTab === 'all' ? inventory : activeTab === 'low' ? lowStock : expiring;
  const currentData = rawData.filter(item => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const name = (item.product_name || item.name || '').toLowerCase();
    const code = (item.product_code || item.code || '').toLowerCase();
    const batch = (item.batch_no || '').toLowerCase();
    return name.includes(term) || code.includes(term) || batch.includes(term);
  });

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">Inventory</h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Monitor batch stocks, expiry schedules, and reorder levels</p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="card p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400" size={14} />
          <input
            type="text"
            placeholder="Search inventory by product code, name, or batch number..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setSearchParams(e.target.value ? { search: e.target.value } : {});
            }}
            className="input pl-9 pr-4 py-1.5 text-xs w-full bg-dark-800 border-white/10 text-white"
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                isSelected
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-dark-800 border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              <Icon size={14} className={isSelected ? 'text-white' : 'text-slate-400'} />
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-black font-mono ${
                isSelected ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-400'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inventory Table Card */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex-grow">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : currentData.length === 0 ? (
          <div className="text-center py-16">
            <Package size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
            <p className="text-slate-400 dark:text-dark-400 text-xs">No batches found matching filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
            <div className="overflow-y-auto max-h-[55vh] custom-scrollbar">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Product Code</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Product Name</th>
                    {(activeTab === 'all' || activeTab === 'low') && (
                      <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Batch No</th>
                    )}
                    {(activeTab === 'all' || activeTab === 'low') && (
                      <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Expiry Date</th>
                    )}
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Qty</th>
                    {activeTab === 'low' && (
                      <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Reorder Level</th>
                    )}
                    {activeTab === 'expiring' && (
                      <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Days to Expiry</th>
                    )}
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-dark-900/35">
                  {currentData.map((item, index) => {
                    const isLowStock = activeTab === 'low' || (item.total_stock && item.total_stock < item.reorder_level);
                    const daysToExpiry = item.expiry_date ? Math.ceil((new Date(item.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)) : null;

                    return (
                      <tr key={index} className="hover:bg-white/5 transition-colors">
                        <td className="px-2.5 py-1.5 font-mono text-primary-400">{item.product_code || item.code}</td>
                        <td className="px-2.5 py-1.5 font-bold text-white max-w-[220px] truncate" title={item.product_name || item.name}>
                          {item.product_name || item.name}
                        </td>
                        {(activeTab === 'all' || activeTab === 'low') && (
                          <td className="px-2.5 py-1.5 font-mono text-slate-300">{item.batch_no || '-'}</td>
                        )}
                        {(activeTab === 'all' || activeTab === 'low') && (
                          <td className="px-2.5 py-1.5 text-slate-300 font-mono">{item.expiry_date || '-'}</td>
                        )}
                        <td className="px-2.5 py-1.5 text-white font-bold text-right font-mono">{item.quantity}</td>
                        {activeTab === 'low' && (
                          <td className="px-2.5 py-1.5 text-dark-300 text-right font-mono">{item.reorder_level}</td>
                        )}
                        {activeTab === 'expiring' && (
                          <td className="px-2.5 py-1.5 text-right font-mono">
                            {daysToExpiry < 0 ? (
                              <span className="text-red-400 font-black">Expired ({Math.abs(daysToExpiry)}d ago)</span>
                            ) : daysToExpiry === 0 ? (
                              <span className="text-rose-500 font-bold">Expires Today</span>
                            ) : (
                              <span className="text-amber-400 font-bold">{daysToExpiry}d remaining</span>
                            )}
                          </td>
                        )}
                        <td className="px-2.5 py-1.5 text-center">
                          {activeTab === 'expiring' ? (
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                              daysToExpiry <= 0 
                                ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                                : daysToExpiry < 15 
                                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}>
                              {daysToExpiry < 0 ? 'EXPIRED' : daysToExpiry === 0 ? 'TODAY' : daysToExpiry < 15 ? 'CRITICAL' : 'ALERT'}
                            </span>
                          ) : isLowStock ? (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              Low Stock
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              In Stock
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
