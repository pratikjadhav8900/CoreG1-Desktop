import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Phone, MapPin, FileText, Plus } from 'lucide-react';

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
    
    const name = formData.name.trim();
    const phone = formData.phone ? formData.phone.trim() : '';
    const address = formData.address ? formData.address.trim() : '';
    const gst_no = formData.gst_no ? formData.gst_no.trim().toUpperCase() : '';

    if (!name) {
      alert('Please enter a name');
      return;
    }

    if (phone && !/^[0-9+\s\-]{7,15}$/.test(phone)) {
      alert('Please enter a valid phone number (7 to 15 digits)');
      return;
    }

    if (gst_no && gst_no.length !== 15) {
      alert('GST Number must be 15 characters long if provided');
      return;
    }

    setLoading(true);
    try {
      const apiMethod = type === 'customer' 
        ? window.electronAPI.customers.createInline
        : window.electronAPI.suppliers.createInline;
      
      const result = await apiMethod({
        name,
        phone,
        address,
        gst_no
      });
      
      alert(`${type === 'customer' ? 'Customer' : 'Supplier'} created successfully!`);
      setFormData({ name: '', phone: '', address: '', gst_no: '' });
      onSuccess?.(result);
      onClose();
    } catch (error) {
      console.error(`Failed to create ${type}:`, error);
      alert(`Failed to create ${type}: ${error?.message || 'Unknown error. Check console.'}`);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const title = type === 'customer' ? 'Add New Customer' : 'Add New Supplier';
  const subtitle = type === 'customer' ? 'Quick customer registration' : 'Quick supplier registration';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-dark-800 rounded-lg border border-white/[0.07] shadow-2xl max-w-md w-full overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-dark-800/95">
            <div>
              <h2 className="text-base font-bold text-white">{title}</h2>
              <p className="text-dark-400 text-[10px]">{subtitle}</p>
            </div>
            <button
              onClick={onClose}
              className="p-1 hover:bg-white/10 rounded text-dark-400 hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-4 space-y-3">
            {/* Name */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Party / Company Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input text-xs w-full"
                placeholder={`Enter ${type} name`}
                required
                autoFocus
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Contact Phone
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-900 border-white/10 text-white font-mono focus:border-primary-500"
                placeholder="e.g., 9876543210"
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                Address
              </label>
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="input text-xs w-full"
                rows="2"
                placeholder="Street address, city, area"
              />
            </div>

            {/* GST Number */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                GST Number (GSTIN)
              </label>
              <input
                type="text"
                value={formData.gst_no}
                onChange={(e) => setFormData({ ...formData, gst_no: e.target.value.toUpperCase() })}
                className="input py-1.5 px-3 text-xs w-full bg-dark-900 border-white/10 text-white font-mono uppercase focus:border-primary-500"
                placeholder="e.g., 27AAAAA0000A1Z5"
                maxLength={15}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary py-1.5 px-3 text-xs border-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary py-1.5 px-3.5 text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>{loading ? 'Creating...' : (type === 'customer' ? 'Save Customer' : 'Save Supplier')}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
