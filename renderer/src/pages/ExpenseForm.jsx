import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, Wallet, CreditCard, Banknote, Landmark } from 'lucide-react';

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
    if (!formData.category || !formData.amount || parseFloat(formData.amount) <= 0) {
      alert('Please fill in all required fields accurately.');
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
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2 flex items-center gap-3">
            <Wallet className="text-primary-500" />
            {id ? 'Edit Expense' : 'New Expense'}
          </h1>
          <p className="text-slate-500 dark:text-dark-400">{id ? 'Update expense details' : 'Record a new business expense'}</p>
        </div>
        <button
          onClick={() => navigate('/expenses')}
          className="p-2.5 rounded-full bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-400 dark:text-dark-400 transition-all shadow-sm border border-slate-200 dark:border-white/10"
        >
          <X size={24} />
        </button>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSubmit}
        className="card space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Date */}
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-2">Expense Date *</label>
            <input
              type="date"
              required
              value={formData.expense_date}
              onChange={(e) => setFormData({ ...formData, expense_date: e.target.value })}
              className="input w-full"
            />
          </div>

          {/* Amount */}
          <div>
            <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="input w-full text-2xl font-black text-primary-600 dark:text-primary-400"
            />
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-dark-200 mb-2">Category *</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-3">
            {predefinedCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFormData({ ...formData, category: cat })}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                  formData.category === cat
                    ? 'bg-primary-500 border-primary-500 text-white shadow-lg shadow-primary-500/30'
                    : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-white/5 text-slate-500 dark:text-dark-400 hover:border-primary-500/50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            placeholder="Or type custom category..."
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            className="input w-full"
          />
        </div>

        {/* Payment Mode */}
        <div>
            <label className="block text-sm font-medium text-dark-200 mb-2">Payment Mode</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { id: 'CASH', icon: Banknote, label: 'Cash' },
                    { id: 'UPI', icon: CreditCard, label: 'UPI' },
                    { id: 'CARD', icon: CreditCard, label: 'Card' },
                    { id: 'CHEQUE', icon: Landmark, label: 'Cheque' }
                ].map((mode) => {
                    const Icon = mode.icon;
                    return (
                        <button
                            key={mode.id}
                            type="button"
                            onClick={() => setFormData({ ...formData, payment_mode: mode.id })}
                            className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                                formData.payment_mode === mode.id
                                    ? 'border-primary-500 bg-primary-500/5 text-primary-600 dark:text-primary-400'
                                    : 'border-slate-100 dark:border-white/5 bg-white dark:bg-dark-800 text-slate-400 dark:text-dark-400 hover:border-slate-200'
                            }`}
                        >
                            <Icon size={24} />
                            <span className="text-[10px] font-bold uppercase tracking-wider">{mode.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-dark-200 mb-2">Description / Remarks</label>
          <textarea
            placeholder="Add details about the expense..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="input w-full h-32 resize-none pt-3"
          />
        </div>

        <div className="flex gap-4 pt-4">
          <button
            type="button"
            onClick={() => navigate('/expenses')}
            className="btn-secondary flex-1 flex items-center justify-center gap-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex-1 flex items-center justify-center gap-2"
          >
            <Save size={20} />
            {saving ? 'Saving...' : (id ? 'Update Expense' : 'Save Expense')}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
