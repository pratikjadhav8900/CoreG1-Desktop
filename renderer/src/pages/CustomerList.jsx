import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Edit, Trash2, Users, Eye, Download, X } from 'lucide-react';

export default function CustomerList() {
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedCustomerLedger, setSelectedCustomerLedger] = useState(null);
  const [ledgerData, setLedgerData] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.customers.getAll({ search: searchTerm });
      setCustomers(data || []);
    } catch (error) {
      console.error('Failed to load customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewLedger = async (customer) => {
    setSelectedCustomerLedger(customer);
    setLedgerLoading(true);
    try {
      if (window.electronAPI && window.electronAPI.customers.getLedger) {
        const data = await window.electronAPI.customers.getLedger(customer.id);
        setLedgerData(data || []);
      }
    } catch (error) {
      console.error('Failed to load customer ledger:', error);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this customer?')) {
      try {
        await window.electronAPI.customers.delete(id);
        loadCustomers();
      } catch (error) {
        console.error('Failed to delete customer:', error);
        alert('Failed to delete customer');
      }
    }
  };

  const downloadLedgerPDF = async (id) => {
    try {
      const result = await window.electronAPI.customers.downloadLedgerPDF(id);
      if (result?.success) {
        alert(`✅ Customer Ledger PDF saved to:\n${result.filePath}`);
      }
    } catch (error) {
      console.error('Failed to download ledger PDF:', error);
      alert('Failed to download PDF: ' + (error.message || error));
    }
  };

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">Customers</h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Manage customer accounts and balances</p>
        </div>
        <Link 
          to="/customers/new" 
          className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Plus size={14} />
          <span>Add Customer</span>
        </Link>
      </div>

      {/* Search & Filter */}
      <div className="card p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400" size={14} />
          <input
            type="text"
            placeholder="Search customers by name, phone, GST, or Food License No..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyUp={(e) => e.key === 'Enter' && loadCustomers()}
            className="input pl-9 pr-4 py-1.5 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
          />
        </div>
      </div>

      {/* Customers Table */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex-grow">
        <div className="flex justify-between items-center mb-2.5">
          <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Customer Directory</h3>
          <span className="text-xs text-dark-400 bg-white/5 px-2 py-0.5 rounded">
            {customers.length} Accounts
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : customers.length === 0 ? (
          <div className="text-center py-16">
            <Users size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
            <p className="text-slate-400 dark:text-dark-400 text-xs">No customers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
            <div className="overflow-y-auto max-h-[60vh] custom-scrollbar">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Customer Name</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Phone</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Email</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">City</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Credit Limit</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Balance</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-dark-900/35">
                  {customers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-2.5 py-1.5 font-bold text-white max-w-[220px]">
                        <div className="truncate" title={customer.name}>{customer.name}</div>
                        {customer.food_license_no && (
                          <div className="text-[9px] text-dark-400 font-normal font-mono">FSSAI: {customer.food_license_no}</div>
                        )}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-300 font-mono">{customer.phone || '-'}</td>
                      <td className="px-2.5 py-1.5 text-dark-300 truncate max-w-[150px]">{customer.email || '-'}</td>
                      <td className="px-2.5 py-1.5 text-slate-300">{customer.city || '-'}</td>
                      <td className="px-2.5 py-1.5 text-slate-300 text-right">₹{customer.credit_limit?.toFixed(2) || '0.00'}</td>
                      <td className={`px-2.5 py-1.5 font-bold text-right ${customer.current_balance > 0 ? 'text-red-400 font-black' : 'text-emerald-400'}`}>
                        ₹{customer.current_balance?.toFixed(2) || '0.00'}
                      </td>
                      <td className="px-2.5 py-1.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleViewLedger(customer)}
                            className="p-1 rounded hover:bg-white/10 text-primary-400 hover:text-primary-300 transition-colors"
                            title="View Customer Ledger"
                          >
                            <Eye size={14} />
                          </button>
                          <Link
                            to={`/customers/edit/${customer.id}`}
                            className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                            title="Edit Customer"
                          >
                            <Edit size={14} />
                          </Link>
                          <button
                            onClick={() => downloadLedgerPDF(customer.id)}
                            className="p-1 rounded hover:bg-white/10 text-emerald-400 hover:text-emerald-300 transition-colors"
                            title="Download Ledger PDF"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(customer.id)}
                            className="p-1 rounded hover:bg-white/10 text-red-400 hover:text-red-300 transition-colors"
                            title="Delete Customer"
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

      {/* Customer Ledger Modal */}
      {selectedCustomerLedger && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }} 
            animate={{ opacity: 1, scale: 1 }} 
            className="bg-dark-800 border border-white/[0.07] rounded-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto custom-scrollbar shadow-2xl"
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-white/10 flex justify-between items-center sticky top-0 bg-dark-800/95 backdrop-blur-md z-10">
              <div>
                <h3 className="text-base font-bold text-white">{selectedCustomerLedger.name} — Statement</h3>
                <p className="text-[10px] text-dark-400">
                  Phone: {selectedCustomerLedger.phone || 'N/A'} | Balance: ₹{selectedCustomerLedger.current_balance?.toFixed(2) || '0.00'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadLedgerPDF(selectedCustomerLedger.id)}
                  className="btn-primary py-1 px-3 text-xs flex items-center gap-1.5 font-semibold"
                >
                  <Download size={12} />
                  <span>Download PDF</span>
                </button>
                <button 
                  onClick={() => setSelectedCustomerLedger(null)} 
                  className="p-1 hover:bg-white/10 rounded text-dark-400 hover:text-white transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-4 space-y-3">
              {ledgerLoading ? (
                <div className="py-8 text-center text-dark-400 text-xs">Loading ledger statement...</div>
              ) : ledgerData.length === 0 ? (
                <div className="py-8 text-center text-dark-400 text-xs">No ledger transactions found for this customer.</div>
              ) : (
                <div className="overflow-hidden border border-white/10 rounded-lg">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-dark-700/60 text-dark-300">
                      <tr>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px]">Date</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px]">Type</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px]">Ref No</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Debit</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Credit</th>
                        <th className="px-3 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-dark-900/35">
                      {ledgerData.map((row, i) => (
                        <tr key={i} className="hover:bg-white/5 transition-colors">
                          <td className="px-3 py-1.5 text-slate-300">{row.transaction_date}</td>
                          <td className="px-3 py-1.5">
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20 font-bold uppercase">
                              {row.transaction_type}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 font-mono text-slate-300">{row.reference_no || '-'}</td>
                          <td className="px-3 py-1.5 text-red-400 text-right">₹{row.debit?.toFixed(2) || '0.00'}</td>
                          <td className="px-3 py-1.5 text-emerald-400 text-right">₹{row.credit?.toFixed(2) || '0.00'}</td>
                          <td className="px-3 py-1.5 font-bold text-white text-right">₹{row.balance?.toFixed(2) || '0.00'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
