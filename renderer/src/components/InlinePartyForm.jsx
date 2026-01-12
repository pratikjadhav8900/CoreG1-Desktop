import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Phone, MapPin, FileText } from 'lucide-react';

export default function InlinePartyForm({ isOpen, onClose, type = 'customer', onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    gst_no: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      alert('Please enter a name');
      return;
    }

    setLoading(true);
    try {
      const apiMethod = type === 'customer' 
        ? window.electronAPI.customers.createInline
        : window.electronAPI.suppliers.createInline;
      
      const result = await apiMethod(formData);
      
      alert(`${type === 'customer' ? 'Customer' : 'Supplier'} created successfully!`);
      onSuccess?.(result);
      onClose();
    } catch (error) {
      console.error(`Failed to create ${type}:`, error);
      alert(`Failed to create ${type}`);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const title = type === 'customer' ? 'Add New Customer' : 'Add New Supplier';
  const subtitle = type === 'customer' ? 'Quick customer creation' : 'Quick supplier creation';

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
              <h2 className="text-xl font-bold text-white">{title}</h2>
              <p className="text-dark-400 text-sm">{subtitle}</p>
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
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                <User className="inline mr-1" size={16} />
                Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input w-full"
                placeholder={`Enter ${type} name`}
                required
                autoFocus
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                <Phone className="inline mr-1" size={16} />
                Contact Number
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="input w-full"
                placeholder="Enter phone number"
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                <MapPin className="inline mr-1" size={16} />
                Address
              </label>
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="input w-full"
                rows="2"
                placeholder="Enter address"
              />
            </div>

            {/* GST Number */}
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                <FileText className="inline mr-1" size={16} />
                GST Number
              </label>
              <input
                type="text"
                value={formData.gst_no}
                onChange={(e) => setFormData({ ...formData, gst_no: e.target.value.toUpperCase() })}
                className="input w-full"
                placeholder="e.g., 27AABCU9603R1ZM"
                maxLength="15"
              />
              <p className="text-xs text-dark-400 mt-1">Optional - 15 characters</p>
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
                {loading ? 'Creating...' : `Create ${type === 'customer' ? 'Customer' : 'Supplier'}`}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
