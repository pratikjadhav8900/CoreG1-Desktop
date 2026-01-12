import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CreditCard, Search, DollarSign, Calendar, User, CheckCircle } from 'lucide-react';
import PaymentEntryModal from '../components/PaymentEntryModal';

export default function CreditSales() {
  const [creditSales, setCreditSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    customerId: ''
  });
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);

  useEffect(() => {
    loadCreditSales();
    loadCustomers();
  }, []);

  const loadCreditSales = async () => {
    try {
      const data = await window.electronAPI.sales.getCreditSales(filters);
      setCreditSales(data || []);
    } catch (error) {
      console.error('Failed to load credit sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.customers.getAll();
      setCustomers(data || []);
    } catch (error) {
      console.error('Failed to load customers:', error);
    }
  };

  const calculateDaysAging = (saleDate) => {
    const today = new Date();
    const sale = new Date(saleDate);
    const diffTime = Math.abs(today - sale);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const totalPending = creditSales.reduce((sum, sale) => sum + (sale.net_amount || 0), 0);

  const handleQuickPay = async (sale) => {
    try {
      const entries = await window.electronAPI.sales.getPaymentEntries(sale.id);
      const totalPaid = (entries || []).reduce((sum, e) => sum + e.amount, 0);
      const remaining = sale.net_amount - totalPaid;

      if (remaining <= 0) {
        alert('This sale is already fully paid');
        return;
      }

      await window.electronAPI.sales.createPaymentEntry({
        sale_id: sale.id,
        entry_type: 'CASH',
        amount: remaining,
        entry_date: new Date().toISOString().split('T')[0],
        remarks: 'Quick Credit Settlement'
      });

      alert('Credit settled successfully!');
      loadCreditSales();
    } catch (error) {
      console.error('Failed to settle credit:', error);
      alert('Failed to update status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Credit Sales</h1>
          <p className="text-dark-400">Manage pending payments and credit invoices</p>
        </div>
        <div className="text-right">
          <p className="text-dark-400 text-sm">Total Pending</p>
          <p className="text-3xl font-bold text-amber-400">₹{totalPending.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-2">Customer</label>
            <select
              value={filters.customerId}
              onChange={(e) => setFilters({ ...filters, customerId: e.target.value })}
              className="input w-full"
            >
              <option value="">All Customers</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={loadCreditSales} className="btn-primary w-full">
              <Search size={20} className="inline mr-2" />
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Credit Sales Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : creditSales.length === 0 ? (
          <div className="text-center py-12">
            <CreditCard size={48} className="mx-auto text-dark-600 mb-4" />
            <p className="text-dark-400">No pending credit sales found</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Aging (Days)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {creditSales.map((sale) => {
                  const aging = calculateDaysAging(sale.sale_date);
                  const agingColor = aging > 30 ? 'text-red-400' : aging > 15 ? 'text-amber-400' : 'text-emerald-400';
                  
                  return (
                    <tr key={sale.id}>
                      <td className="font-mono">#{sale.id}</td>
                      <td>{sale.sale_date}</td>
                      <td>{sale.customer_name || 'Walk-in'}</td>
                      <td className="font-semibold">₹{sale.net_amount?.toFixed(2)}</td>
                      <td>
                        <span className={`font-bold ${agingColor}`}>{aging} days</span>
                      </td>
                      <td>
                        <span className={`badge ${sale.delivery_status === 'DELIVERED' ? 'badge-warning' : 'badge-secondary'}`}>
                          {sale.delivery_status === 'DELIVERED' ? 'Delivered + Cash Pending' : 'Pending Delivery'}
                        </span>
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setSelectedSale(sale);
                              setShowPaymentModal(true);
                            }}
                            className="btn-secondary flex items-center gap-2"
                            title="Add manual amount or cheque"
                          >
                            <DollarSign size={18} />
                            Manual
                          </button>
                          <button
                            onClick={() => handleQuickPay(sale)}
                            className="btn-primary flex items-center gap-2"
                            title="Settle full balance with Cash"
                          >
                            <CheckCircle size={18} />
                            Quick Pay
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Payment Entry Modal */}
      <PaymentEntryModal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setSelectedSale(null);
        }}
        saleId={selectedSale?.id}
        saleAmount={selectedSale?.net_amount}
        onSuccess={() => {
          setShowPaymentModal(false);
          setSelectedSale(null);
          loadCreditSales();
        }}
      />
    </div>
  );
}
