import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Edit, Trash2, ShoppingBag, X, CheckCircle, Download, FileText } from 'lucide-react';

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

  const downloadPurchasePDF = async (id) => {
    try {
      const result = await window.electronAPI.purchases.downloadPDF(id);
      if (result?.success) {
        alert(`✅ Purchase Order PDF saved to:\n${result.filePath}`);
      }
    } catch (error) {
      console.error('Failed to download purchase PDF:', error);
      alert('Failed to download PDF: ' + (error.message || error));
    }
  };

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">Purchase Orders</h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">View and manage purchase orders and goods receipt</p>
        </div>
        <Link 
          to="/purchases/new" 
          className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Plus size={14} />
          <span>New Purchase</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            />
          </div>
          <div>
            <button 
              onClick={loadPurchases} 
              className="btn-secondary py-1.5 px-3 w-full shadow-sm flex items-center justify-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
            >
              <Search size={14} />
              <span>Filter</span>
            </button>
          </div>
        </div>
      </div>

      {/* Purchases Table */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex-grow">
        <div className="flex justify-between items-center mb-2.5">
          <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Purchase History</h3>
          <span className="text-xs text-dark-400 bg-white/5 px-2 py-0.5 rounded">
            {purchases.length} Records
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : purchases.length === 0 ? (
          <div className="text-center py-16">
            <ShoppingBag size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
            <p className="text-slate-400 dark:text-dark-400 text-xs">No purchase orders found</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
            <div className="overflow-y-auto max-h-[60vh] custom-scrollbar">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Invoice No</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Date</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Supplier</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Subtotal</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Discount</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Tax</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Net Amount</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Status</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-dark-900/35">
                  {purchases.map((purchase) => (
                    <tr key={purchase.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-2.5 py-1.5 font-mono text-xs font-bold text-primary-400">{purchase.invoice_no}</td>
                      <td className="px-2.5 py-1.5 text-slate-300">{purchase.purchase_date}</td>
                      <td className="px-2.5 py-1.5 font-medium text-white max-w-[200px] truncate" title={purchase.supplier_name || 'N/A'}>
                        {purchase.supplier_name || '-'}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-300 text-right">₹{purchase.total_amount?.toFixed(2)}</td>
                      <td className="px-2.5 py-1.5 text-red-400 text-right">-₹{purchase.discount?.toFixed(2)}</td>
                      <td className="px-2.5 py-1.5 text-primary-400 text-right">+₹{purchase.tax_amount?.toFixed(2)}</td>
                      <td className="px-2.5 py-1.5 font-black text-white text-right">₹{purchase.net_amount?.toFixed(2)}</td>
                      <td className="px-2.5 py-1.5 text-center">
                        <button 
                          onClick={() => handleStatusClick(purchase.id)}
                          className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider transition-opacity cursor-pointer ${
                            purchase.payment_status === 'PAID'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {purchase.payment_status || 'PENDING'}
                        </button>
                      </td>
                      <td className="px-2.5 py-1.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Link
                            to={`/purchases/edit/${purchase.id}`}
                            className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                            title="Edit Purchase"
                          >
                            <Edit size={14} />
                          </Link>
                          <button
                            onClick={() => downloadPurchasePDF(purchase.id)}
                            className="p-1 rounded hover:bg-white/10 text-emerald-400 hover:text-emerald-300 transition-colors"
                            title="Download Purchase PDF"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(purchase.id)}
                            className="p-1 rounded hover:bg-white/10 text-red-400 hover:text-red-300 transition-colors"
                            title="Delete Purchase"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>

      {/* Preview Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dark-800 rounded-lg border border-white/[0.07] shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto custom-scrollbar"
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-white/10 flex justify-between items-center sticky top-0 bg-dark-800/95 backdrop-blur-md z-10">
              <div>
                <h2 className="text-base font-bold text-white">Purchase Order #{previewData.invoice_no}</h2>
                <p className="text-[10px] text-dark-400 font-medium">Date: {previewData.purchase_date}</p>
              </div>
              <button 
                onClick={() => setPreviewData(null)} 
                className="p-1 hover:bg-white/10 rounded text-dark-400 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 space-y-4">
              {/* Supplier & Summary Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
                  <h3 className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Supplier Details</h3>
                  <p className="text-white text-sm font-bold">{previewData.supplier?.name || 'N/A'}</p>
                  {previewData.supplier?.phone && <p className="text-dark-300 text-xs">{previewData.supplier?.phone}</p>}
                  {previewData.supplier?.address && <p className="text-dark-400 text-[10px]">{previewData.supplier?.address}</p>}
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
                  <h3 className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Order Summary</h3>
                  <div className="flex justify-between text-xs text-dark-300">
                    <span>Subtotal:</span>
                    <span className="text-white font-bold">₹{previewData.total_amount?.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-blue-400 font-bold">
                    <span>Tax:</span>
                    <span>₹{previewData.tax_amount?.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-black pt-1 border-t border-white/10 mt-1">
                    <span className="text-white uppercase tracking-wider">Total:</span>
                    <span className="text-blue-400 text-sm">₹{previewData.net_amount?.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div>
                <h3 className="text-[10px] font-bold text-dark-400 uppercase tracking-wider mb-2">Order Items</h3>
                <div className="overflow-hidden rounded-lg border border-white/10">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-dark-700/60 text-dark-300">
                      <tr>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px]">Product</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-center">Batch</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-center">Qty</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Rate</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-dark-900/35">
                      {previewData.items?.map((item, idx) => (
                        <tr key={idx} className="hover:bg-white/5 transition-colors">
                          <td className="px-3 py-1.5 text-white font-bold">{item.product_name}</td>
                          <td className="px-3 py-1.5 text-dark-300 text-center font-mono">{item.batch_no}</td>
                          <td className="px-3 py-1.5 text-dark-300 text-center font-bold">{item.quantity}</td>
                          <td className="px-3 py-1.5 text-dark-300 text-right">₹{item.rate}</td>
                          <td className="px-3 py-1.5 text-white font-black text-right">₹{item.amount?.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-white/10 flex justify-between items-center bg-dark-800/50">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Status:</span>
                <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                  previewData.payment_status === 'PAID'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  {previewData.payment_status || 'PENDING'}
                </span>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setPreviewData(null)} 
                  className="btn-secondary py-1.5 px-3 text-xs border border-white/10"
                >
                  Close
                </button>
                {previewData.payment_status !== 'PAID' && (
                  <button 
                    onClick={handleApprove} 
                    className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <CheckCircle size={14} />
                    <span>Approve & Pay</span>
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
