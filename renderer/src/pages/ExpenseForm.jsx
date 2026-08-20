import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, Wallet } from 'lucide-react';

export default function ExpenseForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    expense_date: new Date().toISOString().split('T')[0],
    category: '',
    description: '',
    amount: '',
    payment_mode: 'CASH'
  });

  const predefinedCategories = [
    'Rent',
    'Electricity',
    'Water',
    'Salaries',
    'Staff Welfare',
    'Maintenance',
    'Supplies',
    'Internet/Phone',
    'Marketing',
    'Taxes',
    'Others'
  ];

  useEffect(() => {
    if (id) {
      loadExpense(id);
    }
  }, [id]);

  const loadExpense = async (expenseId) => {
    setLoading(true);
    try {
      const data = await window.electronAPI.expenses.getById(expenseId);
      if (data) {
        setFormData({
          expense_date: data.expense_date,
          category: data.category,
          description: data.description || '',
          amount: data.amount.toString(),
          payment_mode: data.payment_mode || 'CASH'
        });
      }
    } catch (error) {
      console.error('Failed to load expense:', error);
      alert('Failed to load expense details');
      navigate('/expenses');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.expense_date || !formData.expense_date.trim()) {
      alert('Expense Date is required');
      return;
    }
    if (!formData.category || !formData.category.trim()) {
      alert('Please select or enter an expense category');
      return;
    }
    if (!formData.amount || isNaN(formData.amount) || parseFloat(formData.amount) <= 0) {
      alert('Please enter a valid expense amount greater than zero');
      return;
    }

    setSaving(true);
    try {
      const dataToSave = {
        ...formData,
        amount: parseFloat(formData.amount)
      };

      if (id) {
        await window.electronAPI.expenses.update(id, dataToSave);
        alert('Expense updated successfully!');
      } else {
        await window.electronAPI.expenses.create(dataToSave);
        alert('Expense saved successfully!');
      }
      navigate('/expenses');
    } catch (error) {
      console.error('Failed to save expense:', error);
      alert('Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5 flex items-center gap-2">
            <Wallet size={18} className="text-blue-400" />
            {id ? 'Edit Expense' : 'New Expense'}
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">
            {id ? 'Update business expense details and classification' : 'Record a new cash, cheque, or digital transaction'}
          </p>
        </div>
        <div className="flex gap-2">
          <button 
            type="button" 
            onClick={() => navigate('/expenses')} 
            className="btn-secondary py-1.5 px-3 shadow-sm flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
          >
            <X size={14} />
            Cancel
          </button>
          <button 
            type="button" 
            onClick={handleSubmit} 
            disabled={saving} 
            className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold"
          >
            <Save size={14} />
            {saving ? 'Saving...' : (id ? 'Update Expense' : 'Save Expense')}
          </button>
        </div>
      </div>

      {/* Form Card */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-4 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Expense Date *
              </label>
              <input
                type="date"
                required
                value={formData.expense_date}
                onChange={(e) => setFormData({ ...formData, expense_date: e.target.value })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Amount (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold focus:border-primary-500"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
              >
                <option value="">Select Category</option>
                {predefinedCategories.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Payment Mode
              </label>
              <select
                value={formData.payment_mode}
                onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500 font-bold"
              >
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer (IMPS/NEFT)</option>
                <option value="UPI">UPI / Digital</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CARD">Debit/Credit Card</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Description / Memo
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500 font-medium"
                rows="3"
                placeholder="Details about vendor, purpose, or reference numbers..."
              />
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
