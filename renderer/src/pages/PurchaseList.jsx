import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Edit, Trash2, ShoppingBag } from 'lucide-react';

export default function PurchaseList() {
  const [purchases, setPurchases] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: ''
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPurchases();
  }, []);

  const loadPurchases = async () => {
    try {
      const data = await window.electronAPI.purchases.getAll(filters);
      setPurchases(data || []);
    } catch (error) {
      console.error('Failed to load purchases:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this purchase?')) {
      try {
        await window.electronAPI.purchases.delete(id);
        loadPurchases();
      } catch (error) {
        console.error('Failed to delete purchase:', error);
        alert('Failed to delete purchase');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Purchase Orders</h1>
          <p className="text-dark-400">Manage purchase orders and goods receipt</p>
        </div>
        <Link to="/purchases/new" className="btn-primary flex items-center gap-2">
          <Plus size={20} />
          New Purchase
        </Link>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-2">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input w-full"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-2">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input w-full"
            />
          </div>
          <div className="flex items-end">
            <button onClick={loadPurchases} className="btn-primary w-full">
              <Search size={20} className="inline mr-2" />
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Purchases Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : purchases.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingBag size={48} className="mx-auto text-dark-600 mb-4" />
            <p className="text-dark-400">No purchases found</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Total Amount</th>
                  <th>Discount</th>
                  <th>Tax</th>
                  <th>Net Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td className="font-mono">{purchase.invoice_no}</td>
                    <td>{purchase.purchase_date}</td>
                    <td>{purchase.supplier_name || '-'}</td>
                    <td>₹{purchase.total_amount?.toFixed(2)}</td>
                    <td>₹{purchase.discount?.toFixed(2)}</td>
                    <td>₹{purchase.tax_amount?.toFixed(2)}</td>
                    <td className="font-semibold">₹{purchase.net_amount?.toFixed(2)}</td>
                    <td>
                      <span className={`badge ${purchase.payment_status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                        {purchase.payment_status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/purchases/edit/${purchase.id}`}
                          className="p-2 rounded-lg hover:bg-white/5 text-primary-400 hover:text-primary-300 transition-colors"
                        >
                          <Edit size={18} />
                        </Link>
                        <button
                          onClick={() => handleDelete(purchase.id)}
                          className="p-2 rounded-lg hover:bg-white/5 text-red-400 hover:text-red-300 transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}
