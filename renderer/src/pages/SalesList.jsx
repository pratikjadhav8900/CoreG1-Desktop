import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Eye, Trash2, ShoppingCart, FileText, X, CheckCircle, Truck, DollarSign, CreditCard, Info } from 'lucide-react';
import PaymentEntryModal from '../components/PaymentEntryModal';

export default function SalesList() {
  const [sales, setSales] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: ''
  });
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSaleForPayment, setSelectedSaleForPayment] = useState(null);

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

  const [previewData, setPreviewData] = useState(null);

  const handleStatusClick = async (id) => {
    try {
      const data = await window.electronAPI.sales.getById(id);
      const paymentEntries = await window.electronAPI.sales.getPaymentEntries(id);
      const customer = data.customer_id ? await window.electronAPI.customers.getById(data.customer_id) : null;
      setPreviewData({ ...data, paymentEntries, customer });
    } catch (error) {
      console.error('Failed to load sale details:', error);
    }
  };

  const handleMarkDelivered = async () => {
    if (!previewData) return;
    try {
      await window.electronAPI.sales.updateDeliveryStatus(previewData.id, 'DELIVERED');
      alert('Marked as delivered!');
      setPreviewData(null);
      loadSales();
    } catch (error) {
      console.error('Failed to update delivery status:', error);
      alert('Failed to update status');
    }
  };

  const handleAddPayment = () => {
    setSelectedSaleForPayment(previewData);
    setShowPaymentModal(true);
  };

  const handleMarkPaid = async () => {
    if (!previewData) return;
    try {
      const totalPaid = (previewData.paymentEntries || []).reduce((sum, e) => sum + e.amount, 0);
      const remaining = previewData.net_amount - totalPaid;
      
      if (remaining <= 0) {
        alert('This sale is already fully paid');
        return;
      }

      await window.electronAPI.sales.createPaymentEntry({
        sale_id: previewData.id,
        entry_type: 'CASH',
        amount: remaining,
        entry_date: new Date().toISOString().split('T')[0],
        remarks: 'Quick Settlement'
      });

      alert('Balance marked as Paid!');
      setPreviewData(null);
      loadSales();
    } catch (error) {
      console.error('Failed to mark as paid:', error);
      alert('Failed to update status');
    }
  };

  const getStatusBadge = (sale) => {
    const { delivery_status, cash_received_status, has_cheque } = sale;
    
    if (delivery_status === 'DELIVERED' && cash_received_status === 'RECEIVED') {
      const text = has_cheque > 0 ? 'Delivered + Cheque Received' : 'Delivered + Cash Received';
      return { text, class: 'badge-success' };
    }
    if (delivery_status === 'DELIVERED' && cash_received_status === 'PENDING') {
      return { text: 'Delivered + Cash Pending', class: 'badge-warning' };
    }
    if (delivery_status === 'PENDING') {
      return { text: 'Pending Delivery', class: 'badge-secondary' };
    }
    return { text: sale.payment_status, class: 'badge-success' };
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gradient mb-1 sm:mb-2">Sales History</h1>
          <p className="text-xs sm:text-sm text-dark-400">View and manage all sales transactions</p>
        </div>
        <Link to="/sales/new" className="btn-primary flex items-center justify-center gap-2 w-full sm:w-auto py-2.5 shadow-lg shadow-primary-500/20">
          <Plus size={20} />
          <span className="font-bold">New Sale</span>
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
                      <button
                        onClick={() => handleStatusClick(sale.id)}
                        className={`badge ${getStatusBadge(sale).class} hover:ring-2 hover:ring-white/20 transition-all cursor-pointer flex items-center gap-1.5`}
                        title="Click to view details"
                      >
                        <Info size={14} className="opacity-70" />
                        {getStatusBadge(sale).text}
                      </button>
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
                <h2 className="text-xl font-bold text-white">Sale Invoice #{previewData.id}</h2>
                <p className="text-dark-400">{previewData.sale_date}</p>
              </div>
              <button onClick={() => setPreviewData(null)} className="p-2 hover:bg-white/5 rounded-lg text-dark-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Customer Info */}
              <div className="grid grid-cols-2 gap-4">
                 <div className="p-4 rounded-lg bg-dark-700/50 border border-white/5">
                    <h3 className="text-sm font-semibold text-dark-400 uppercase mb-2">Customer Details</h3>
                    <p className="text-white text-lg font-medium">{previewData.customer?.name || 'Walk-in Customer'}</p>
                    <p className="text-dark-300">{previewData.customer?.phone || '-'}</p>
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
                                    <td className="p-3 text-dark-300 text-center">{item.batch_no || '-'}</td>
                                    <td className="p-3 text-dark-300 text-center">{item.quantity}</td>
                                    <td className="p-3 text-dark-300 text-right">₹{item.rate}</td>
                                    <td className="p-3 text-white font-medium text-right">₹{item.amount?.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                 </div>
              </div>

              {/* Payment Entries */}
              {previewData.paymentEntries && previewData.paymentEntries.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-dark-400 uppercase mb-3">Payment History</h3>
                  <div className="space-y-2">
                    {previewData.paymentEntries.map((entry, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-dark-700/50 border border-white/5 flex justify-between items-center">
                        <div>
                          <div className="flex items-center gap-2">
                            {entry.entry_type === 'CASH' ? (
                              <DollarSign size={16} className="text-emerald-400" />
                            ) : (
                              <CreditCard size={16} className="text-blue-400" />
                            )}
                            <span className="text-white font-medium">{entry.entry_type}</span>
                          </div>
                          <p className="text-xs text-dark-400 mt-1">{entry.entry_date}</p>
                          {entry.entry_type === 'CHEQUE' && (
                            <p className="text-xs text-dark-400">
                              Cheque #{entry.cheque_no} - {entry.bank_name}
                            </p>
                          )}
                        </div>
                        <span className="text-emerald-400 font-bold">₹{entry.amount.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-white/10 bg-dark-700/30 space-y-4">
              {/* Status Display */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-dark-400 text-sm block mb-1">Delivery Status:</span>
                  <span className={`badge ${previewData.delivery_status === 'DELIVERED' ? 'badge-success' : 'badge-secondary'}`}>
                    {previewData.delivery_status || 'DELIVERED'}
                  </span>
                </div>
                <div>
                  <span className="text-dark-400 text-sm block mb-1">Payment Status:</span>
                  <span className={`badge ${previewData.cash_received_status === 'RECEIVED' ? 'badge-success' : 'badge-warning'}`}>
                    {previewData.cash_received_status || previewData.payment_status}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <button onClick={() => setPreviewData(null)} className="btn-secondary flex-1">Close</button>
                {previewData.delivery_status === 'PENDING' && (
                  <button onClick={handleMarkDelivered} className="btn-primary flex items-center justify-center gap-2 flex-1">
                    <Truck size={18} />
                    Mark Delivered
                  </button>
                )}
                {previewData.cash_received_status === 'PENDING' && (
                  <>
                    <button onClick={handleAddPayment} className="btn-secondary flex items-center justify-center gap-2 flex-1">
                      <DollarSign size={18} />
                      Add Manual
                    </button>
                    <button onClick={handleMarkPaid} className="btn-primary flex items-center justify-center gap-2 flex-1">
                      <CheckCircle size={18} />
                      Approve & Pay (Full)
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Payment Entry Modal */}
      <PaymentEntryModal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setSelectedSaleForPayment(null);
        }}
        saleId={selectedSaleForPayment?.id}
        saleAmount={selectedSaleForPayment?.net_amount}
        onSuccess={() => {
          setShowPaymentModal(false);
          setSelectedSaleForPayment(null);
          setPreviewData(null);
          loadSales();
        }}
      />
    </div>
  );
}
