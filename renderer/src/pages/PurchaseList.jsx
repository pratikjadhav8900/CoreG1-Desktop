import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Edit, Trash2, ShoppingBag, X, CheckCircle } from 'lucide-react';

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

  const [previewData, setPreviewData] = useState(null);

  const handleStatusClick = async (id) => {
    try {
      const data = await window.electronAPI.purchases.getById(id);
      setPreviewData(data);
    } catch (error) {
      console.error('Failed to load purchase details:', error);
    }
  };

  const handleApprove = async () => {
    if (!previewData) return;
    try {
      await window.electronAPI.purchases.updateStatus(previewData.id, 'PAID');
      alert('Purchase Approved Successfully!');
      setPreviewData(null);
      loadPurchases();
    } catch (error) {
      console.error('Failed to approve purchase:', error);
      alert('Failed to approve purchase');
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
                      <button 
                        onClick={() => handleStatusClick(purchase.id)}
                        className={`badge ${purchase.payment_status === 'PAID' ? 'badge-success' : 'badge-warning'} hover:opacity-80 transition-opacity cursor-pointer`}
                      >
                        {purchase.payment_status}
                      </button>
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

      {/* Preview Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-xl border border-white/10 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto custom-scrollbar"
          >
            {/* Header */}
            <div className="p-6 border-b border-white/10 flex justify-between items-center sticky top-0 bg-dark-800 z-10">
              <div>
                <h2 className="text-xl font-bold text-white">Purchase Order #{previewData.invoice_no}</h2>
                <p className="text-dark-400">{previewData.purchase_date}</p>
              </div>
              <button onClick={() => setPreviewData(null)} className="p-2 hover:bg-white/5 rounded-lg text-dark-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Supplier Info */}
              <div className="grid grid-cols-2 gap-4">
                 <div className="p-4 rounded-lg bg-dark-700/50 border border-white/5">
                    <h3 className="text-sm font-semibold text-dark-400 uppercase mb-2">Supplier Details</h3>
                    <p className="text-white text-lg font-medium">{previewData.supplier?.name || 'N/A'}</p>
                    <p className="text-dark-300">{previewData.supplier?.phone}</p>
                 </div>
                 <div className="p-4 rounded-lg bg-dark-700/50 border border-white/5">
                    <h3 className="text-sm font-semibold text-dark-400 uppercase mb-2">Order Summary</h3>
                    <div className="flex justify-between mb-1">
                        <span className="text-dark-300">Subtotal:</span>
                        <span className="text-white">₹{previewData.total_amount?.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between mb-1">
                        <span className="text-dark-300">Tax:</span>
                        <span className="text-white">₹{previewData.tax_amount?.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold pt-2 border-t border-white/10">
                        <span className="text-white">Net Amount:</span>
                        <span className="text-primary-400">₹{previewData.net_amount?.toFixed(2)}</span>
                    </div>
                 </div>
              </div>

              {/* Items Table */}
              <div>
                 <h3 className="text-sm font-semibold text-dark-400 uppercase mb-3">Order Items</h3>
                 <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-dark-700">
                            <tr>
                                <th className="p-3 text-dark-200 font-medium">Product</th>
                                <th className="p-3 text-dark-200 font-medium text-center">Batch</th>
                                <th className="p-3 text-dark-200 font-medium text-center">Qty</th>
                                <th className="p-3 text-dark-200 font-medium text-right">Rate</th>
                                <th className="p-3 text-dark-200 font-medium text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {previewData.items?.map((item, idx) => (
                                <tr key={idx} className="hover:bg-white/5">
                                    <td className="p-3 text-white">{item.product_name}</td>
                                    <td className="p-3 text-dark-300 text-center">{item.batch_no}</td>
                                    <td className="p-3 text-dark-300 text-center">{item.quantity}</td>
                                    <td className="p-3 text-dark-300 text-right">₹{item.rate}</td>
                                    <td className="p-3 text-white font-medium text-right">₹{item.amount?.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-white/10 flex justify-between items-center bg-dark-700/30">
               <div>
                  <span className="text-dark-400 mr-2">Status:</span>
                  <span className={`badge ${previewData.payment_status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                     {previewData.payment_status}
                  </span>
               </div>
               <div className="flex gap-3">
                    <button onClick={() => setPreviewData(null)} className="btn-secondary">Close</button>
                    {previewData.payment_status !== 'PAID' && (
                        <button onClick={handleApprove} className="btn-primary flex items-center gap-2">
                           <CheckCircle size={18} />
                           Approve & Pay
                        </button>
                    )}
               </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
