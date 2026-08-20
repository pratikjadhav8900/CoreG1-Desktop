import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Trash2, Edit3, Wallet } from 'lucide-react';

export default function ExpenseList() {
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    category: '',
    search: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const expenseData = await window.electronAPI.expenses.getAll(filters);
      const categoryData = await window.electronAPI.expenses.getCategories();
      setExpenses(expenseData || []);
      setCategories(categoryData || []);
    } catch (error) {
      console.error('Failed to load expenses:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this expense?')) return;
    try {
      await window.electronAPI.expenses.delete(id);
      loadData();
    } catch (error) {
      console.error('Delete failed:', error);
      alert('Failed to delete expense');
    }
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const applyFilters = () => {
    loadData();
  };

  const resetFilters = () => {
    setFilters({
      startDate: '',
      endDate: '',
      category: '',
      search: ''
    });
    setTimeout(() => loadData(), 0);
  };

  const totalAmount = expenses.reduce((sum, exp) => sum + exp.amount, 0);

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5 flex items-center gap-2">
            <Wallet size={18} className="text-blue-400" />
            Expenses
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Track and manage business operational expenses</p>
        </div>
        <button
          onClick={() => navigate('/expenses/new')}
          className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Plus size={14} />
          <span>Add Expense</span>
        </button>
      </div>

      {/* Filters Card */}
      <div className="card p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Search Description</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400" size={12} />
              <input
                type="text"
                name="search"
                placeholder="Search description..."
                value={filters.search}
                onChange={handleFilterChange}
                className="input pl-8 pr-3 py-1.5 text-xs w-full bg-dark-800 border-white/10 text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Category</label>
            <select
              name="category"
              value={filters.category}
              onChange={handleFilterChange}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            >
              <option value="">All Categories</option>
              {categories.map((cat, idx) => (
                <option key={idx} value={cat.category}>{cat.category}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Start Date</label>
            <input
              type="date"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">End Date</label>
            <input
              type="date"
              name="endDate"
              value={filters.endDate}
              onChange={handleFilterChange}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            />
          </div>
          <div className="flex gap-2">
            <button 
              onClick={applyFilters} 
              className="btn-primary py-1.5 px-3 w-full text-xs font-semibold"
            >
              Filter
            </button>
            <button 
              onClick={resetFilters} 
              className="btn-secondary py-1.5 px-3 w-full text-xs text-slate-300 hover:bg-white/5 border-white/10"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats Header Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="card p-3.5 flex flex-col justify-between">
          <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Total Expenses (Filtered)</span>
          <h2 className="text-2xl font-bold font-mono text-white mt-1">₹{totalAmount.toFixed(2)}</h2>
        </div>
        
        <div className="card p-3.5 flex flex-col justify-between">
          <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Entries Count</span>
          <h2 className="text-2xl font-bold font-mono text-emerald-400 mt-1">{expenses.length} records</h2>
        </div>

        <div className="card p-3.5 flex flex-col justify-between">
          <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Latest Expense Category</span>
          <h2 className="text-base font-semibold text-amber-400 truncate mt-1">
              {expenses.length > 0 ? expenses[0].category : 'None'}
          </h2>
        </div>
      </div>

      {/* Expense List Table Card */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex-grow">
        <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
          <div className="overflow-y-auto max-h-[50vh] custom-scrollbar">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Date</th>
                  <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Category</th>
                  <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Description</th>
                  <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Payment Mode</th>
                  <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Amount</th>
                  <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 bg-dark-900/35">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="text-center py-16">
                      <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                      <p className="text-dark-400">Loading expenses...</p>
                    </td>
                  </tr>
                ) : expenses.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-16 text-dark-400 italic">
                      No expenses found matching filters.
                    </td>
                  </tr>
                ) : (
                  expenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-2.5 py-1.5 font-mono text-slate-300">{expense.expense_date}</td>
                      <td className="px-2.5 py-1.5">
                        <span className="px-2 py-0.5 bg-primary-500/10 text-primary-400 text-[10px] font-bold rounded border border-primary-500/20">
                          {expense.category}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 max-w-xs truncate text-slate-300" title={expense.description}>
                        {expense.description || <span className="text-dark-500 italic">No description</span>}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-300">{expense.payment_mode}</td>
                      <td className="px-2.5 py-1.5 text-right font-bold text-white font-mono">
                        ₹{expense.amount.toFixed(2)}
                      </td>
                      <td className="px-2.5 py-1.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => navigate(`/expenses/edit/${expense.id}`)}
                            className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(expense.id)}
                            className="p-1 rounded hover:bg-white/10 text-red-400 hover:text-red-300 transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
