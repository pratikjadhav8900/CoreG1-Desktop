import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Eye, Trash2, ShoppingCart, FileText } from 'lucide-react';

export default function SalesList() {
  const [sales, setSales] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: ''
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSales();
  }, []);

  const loadSales = async () => {
    try {
      const data = await window.electronAPI.sales.getAll(filters);
      setSales(data || []);
    } catch (error) {
      console.error('Failed to load sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this sale?')) {
      try {
        await window.electronAPI.sales.delete(id);
        loadSales();
      } catch (error) {
        console.error('Failed to delete sale:', error);
        alert('Failed to delete sale');
      }
    }
  };

  const generateInvoice = async (id) => {
    try {
      await window.electronAPI.sales.generateInvoice(id);
      alert('Invoice generated successfully!');
    } catch (error) {
      console.error('Failed to generate invoice:', error);
      alert('Failed to generate invoice');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Sales History</h1>
          <p className="text-dark-400">View and manage all sales transactions</p>
        </div>
        <Link to="/sales/new" className="btn-primary flex items-center gap-2">
          <Plus size={20} />
          New Sale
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
            <button onClick={loadSales} className="btn-primary w-full">
              <Search size={20} className="inline mr-2" />
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Sales Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : sales.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingCart size={48} className="mx-auto text-dark-600 mb-4" />
            <p className="text-dark-400">No sales found</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Total Amount</th>
                  <th>Discount</th>
                  <th>Tax</th>
                  <th>Net Amount</th>
                  <th>Payment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id}>
                    <td className="font-mono">#{sale.id}</td>
                    <td>{sale.sale_date}</td>
                    <td>{sale.customer_name || 'Walk-in'}</td>
                    <td>₹{sale.total_amount?.toFixed(2)}</td>
                    <td>₹{sale.discount?.toFixed(2)}</td>
                    <td>₹{sale.tax_amount?.toFixed(2)}</td>
                    <td className="font-semibold">₹{sale.net_amount?.toFixed(2)}</td>
                    <td>
                      <span className={`badge ${sale.payment_status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                        {sale.payment_status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => generateInvoice(sale.id)}
                          className="p-2 rounded-lg hover:bg-white/5 text-primary-400 hover:text-primary-300 transition-colors"
                          title="Generate Invoice"
                        >
                          <FileText size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(sale.id)}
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
