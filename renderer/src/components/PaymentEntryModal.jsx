import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, DollarSign, FileText } from 'lucide-react';

export default function PaymentEntryModal({ isOpen, onClose, saleId, saleAmount, onSuccess }) {
  const [formData, setFormData] = useState({
    entry_type: 'CASH',
    amount: saleAmount || 0,
    entry_date: new Date().toISOString().split('T')[0],
    cheque_no: '',
    cheque_date: '',
    bank_name: '',
    remarks: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.amount || formData.amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    if (formData.entry_type === 'CHEQUE') {
      if (!formData.cheque_no || !formData.cheque_date || !formData.bank_name) {
        alert('Please fill all cheque details');
        return;
      }
    }

    setLoading(true);
    try {
      await window.electronAPI.sales.createPaymentEntry({
        sale_id: saleId,
        ...formData,
        amount: parseFloat(formData.amount)
      });
      
      alert('Payment entry added successfully!');
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error('Failed to create payment entry:', error);
      alert('Failed to add payment entry');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-dark-800 rounded-xl border border-white/10 shadow-2xl max-w-md w-full"
        >
          {/* Header */}
          <div className="p-6 border-b border-white/10 flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-white">Add Payment Entry</h2>
              <p className="text-dark-400 text-sm">Record cash or cheque payment</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/5 rounded-lg text-dark-400 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Entry Type */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Payment Type *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, entry_type: 'CASH' })}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    formData.entry_type === 'CASH'
                      ? 'border-primary-500 bg-primary-500/10 text-primary-400'
                      : 'border-white/10 text-dark-300 hover:border-white/20'
                  }`}
                >
                  <DollarSign className="mx-auto mb-1" size={20} />
                  <span className="text-sm font-medium">Cash</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, entry_type: 'CHEQUE' })}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    formData.entry_type === 'CHEQUE'
                      ? 'border-primary-500 bg-primary-500/10 text-primary-400'
                      : 'border-white/10 text-dark-300 hover:border-white/20'
                  }`}
                >
                  <FileText className="mx-auto mb-1" size={20} />
                  <span className="text-sm font-medium">Cheque</span>
                </button>
              </div>
            </div>

            {/* Amount */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Amount *
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className="input w-full"
                required
              />
            </div>

            {/* Entry Date */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Payment Date *
              </label>
              <input
                type="date"
                value={formData.entry_date}
                onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })}
                className="input w-full"
                required
              />
            </div>

            {/* Cheque Details (conditional) */}
            {formData.entry_type === 'CHEQUE' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-4 pt-2 border-t border-white/10"
              >
                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-2">
                    Cheque Number *
                  </label>
                  <input
                    type="text"
                    value={formData.cheque_no}
                    onChange={(e) => setFormData({ ...formData, cheque_no: e.target.value })}
                    className="input w-full"
                    required={formData.entry_type === 'CHEQUE'}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-2">
                    Cheque Date *
                  </label>
                  <input
                    type="date"
                    value={formData.cheque_date}
                    onChange={(e) => setFormData({ ...formData, cheque_date: e.target.value })}
                    className="input w-full"
                    required={formData.entry_type === 'CHEQUE'}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-200 mb-2">
                    Bank Name *
                  </label>
                  <input
                    type="text"
                    value={formData.bank_name}
                    onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                    className="input w-full"
                    placeholder="e.g., HDFC Bank"
                    required={formData.entry_type === 'CHEQUE'}
                  />
                </div>
              </motion.div>
            )}

            {/* Remarks */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Remarks (Optional)
              </label>
              <textarea
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="input w-full"
                rows="2"
                placeholder="Add any notes..."
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary flex-1"
                disabled={loading}
              >
                {loading ? 'Adding...' : 'Add Payment'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
