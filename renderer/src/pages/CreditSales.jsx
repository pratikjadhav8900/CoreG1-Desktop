import { useEffect, useState, useMemo } from 'react';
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

  const customerOptions = useMemo(() => {
    return customers.map((customer) => (
      <option key={customer.id} value={customer.id}>
        {customer.name}
      </option>
    ));
  }, [customers]);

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
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5 flex items-center gap-2">
            <CreditCard size={18} className="text-blue-400" />
            Credit Ledger
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Track outstanding balances, aging receivables, and settle unpaid invoices</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-dark-400 uppercase tracking-wider">Total Outstanding Balance</p>
          <p className="text-lg font-black text-amber-400 font-mono">₹{totalPending.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Customer</label>
            <select
              value={filters.customerId}
              onChange={(e) => setFilters({ ...filters, customerId: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold"
            >
              <option value="">All Customers</option>
              {customerOptions}
            </select>
          </div>
          <div>
            <button 
              onClick={loadCreditSales} 
              className="btn-primary py-1.5 px-3 w-full text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Search size={14} />
              <span>Search Ledger</span>
            </button>
          </div>
        </div>
      </div>

      {/* Credit Sales Table Card */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex-grow">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : creditSales.length === 0 ? (
          <div className="text-center py-16">
            <CreditCard size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
            <p className="text-slate-400 dark:text-dark-400 text-xs">No pending credit invoices found</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
            <div className="overflow-y-auto max-h-[50vh] custom-scrollbar">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Invoice No</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Date</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Customer</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Credit Amount</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Aging</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Delivery Status</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-dark-900/35">
                  {creditSales.map((sale) => {
                    const aging = calculateDaysAging(sale.sale_date);
                    const agingColor = aging > 30 ? 'text-red-400' : aging > 15 ? 'text-amber-400' : 'text-emerald-400';
                    
                    return (
                      <tr key={sale.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-2.5 py-1.5 font-mono text-primary-400 font-bold">#{sale.id}</td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-300">{sale.sale_date}</td>
                        <td className="px-2.5 py-1.5 font-bold text-white max-w-[200px] truncate">{sale.customer_name || 'Walk-in'}</td>
                        <td className="px-2.5 py-1.5 text-white font-bold text-right font-mono">₹{sale.net_amount?.toFixed(2)}</td>
                        <td className="px-2.5 py-1.5 text-center font-bold">
                          <span className={`${agingColor}`}>{aging} days</span>
                        </td>
                        <td className="px-2.5 py-1.5">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold border inline-block ${
                            sale.delivery_status === 'DELIVERED' 
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                              : 'bg-slate-500/10 text-slate-300 border-slate-500/20'
                          }`}>
                            {sale.delivery_status === 'DELIVERED' ? 'Cash Pending' : 'Pending Delivery'}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedSale(sale);
                                setShowPaymentModal(true);
                              }}
                              className="btn-secondary py-1 px-2.5 text-[10px] flex items-center gap-1 border-white/10 hover:bg-white/5 text-slate-300"
                              title="Add partial amount or cheque"
                            >
                              <DollarSign size={10} />
                              <span>Manual Pay</span>
                            </button>
                            <button
                              onClick={() => handleQuickPay(sale)}
                              className="btn-primary py-1 px-2.5 text-[10px] flex items-center gap-1 font-semibold"
                              title="Settle full balance with Cash"
                            >
                              <CheckCircle size={10} />
                              <span>Settle Cash</span>
                            </button>
                          </div>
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
