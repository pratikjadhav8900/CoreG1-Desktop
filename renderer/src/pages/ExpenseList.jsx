import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Filter, Calendar, Trash2, Edit3, Wallet } from 'lucide-react';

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
    // We need to wait for state update or pass initial filters to loadData
    setTimeout(() => loadData(), 0);
  };

  const totalAmount = expenses.reduce((sum, exp) => sum + exp.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2 flex items-center gap-3">
            <Wallet className="text-primary-500" />
            Expenses
          </h1>
          <p className="text-slate-500 dark:text-dark-400">Track and manage business expenses</p>
        </div>
        <button
          onClick={() => navigate('/expenses/new')}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} />
          Add Expense
        </button>
      </div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card shadow-lg"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={20} />
            <input
              type="text"
              name="search"
              placeholder="Search description..."
              value={filters.search}
              onChange={handleFilterChange}
              className="input pl-10 w-full"
            />
          </div>
          <div>
            <select
              name="category"
              value={filters.category}
              onChange={handleFilterChange}
              className="input w-full shadow-lg"
            >
              <option value="">All Categories</option>
              {categories.map((cat, idx) => (
                <option key={idx} value={cat.category}>{cat.category}</option>
              ))}
            </select>
          </div>
          <div>
            <input
              type="date"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
              className="input w-full"
            />
          </div>
          <div>
            <input
              type="date"
              name="endDate"
              value={filters.endDate}
              onChange={handleFilterChange}
              className="input w-full"
            />
          </div>
          <div className="flex gap-2">
            <button onClick={applyFilters} className="btn-primary flex-1">Filter</button>
            <button onClick={resetFilters} className="btn-secondary flex-1">Reset</button>
          </div>
        </div>
      </motion.div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="card bg-gradient-to-br from-primary-600 to-primary-800 text-white shadow-xl border-none"
        >
          <p className="text-white/70 text-[10px] font-bold mb-1 uppercase tracking-widest">Total Expenses (Filtered)</p>
          <h2 className="text-3xl font-black">₹{totalAmount.toFixed(2)}</h2>
        </motion.div>
        
        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           transition={{ delay: 0.1 }}
           className="card shadow-lg"
        >
          <p className="text-slate-500 dark:text-dark-400 text-[10px] font-bold mb-1 uppercase tracking-widest">Number of Entries</p>
          <h2 className="text-3xl font-black text-slate-800 dark:text-emerald-400">{expenses.length}</h2>
        </motion.div>

        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           transition={{ delay: 0.2 }}
           className="card shadow-lg"
        >
            <p className="text-slate-500 dark:text-dark-400 text-[10px] font-bold mb-1 uppercase tracking-widest">Latest Expense</p>
            <h2 className="text-xl font-black text-primary-600 dark:text-amber-400 truncate">
                {expenses.length > 0 ? expenses[0].category : 'N/A'}
            </h2>
            {expenses.length > 0 && <p className="text-xs text-dark-500">{expenses[0].expense_date}</p>}
        </motion.div>
      </div>

      {/* Expense List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="card overflow-hidden"
      >
        <div className="overflow-x-auto custom-scrollbar">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Payment Mode</th>
                <th className="text-right">Amount</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-12">
                    <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-dark-400">Loading expenses...</p>
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-dark-400 italic">
                    No expenses found matching your filters.
                  </td>
                </tr>
              ) : (
                expenses.map((expense) => (
                  <tr key={expense.id} className="group transition-colors hover:bg-white/5">
                    <td className="font-medium">{expense.expense_date}</td>
                    <td>
                      <span className="px-2 py-1 bg-primary-500/10 text-primary-400 text-xs rounded-full border border-primary-500/20">
                        {expense.category}
                      </span>
                    </td>
                    <td className="max-w-xs truncate" title={expense.description}>
                      {expense.description || <span className="text-dark-600 italic">No description</span>}
                    </td>
                    <td className="text-sm">{expense.payment_mode}</td>
                    <td className="text-right font-black text-slate-900 dark:text-primary-400">
                      ₹{expense.amount.toFixed(2)}
                    </td>
                    <td className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => navigate(`/expenses/edit/${expense.id}`)}
                          className="p-2 rounded-lg hover:bg-primary-500/20 text-primary-400 transition-all active:scale-90"
                          title="Edit"
                        >
                          <Edit3 size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(expense.id)}
                          className="p-2 rounded-lg hover:bg-red-500/20 text-red-400 transition-all active:scale-90"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
