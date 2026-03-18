import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X } from 'lucide-react';

export default function CustomerForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    gst_no: '',
    credit_limit: '0',
    opening_balance: '0'
  });

  useEffect(() => {
    if (id) {
      loadCustomer();
    }
  }, [id]);

  const loadCustomer = async () => {
    try {
      const customer = await window.electronAPI.customers.getById(parseInt(id));
      if (customer) {
        setFormData(customer);
      }
    } catch (error) {
      console.error('Failed to load customer:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (id) {
        await window.electronAPI.customers.update(parseInt(id), formData);
      } else {
        await window.electronAPI.customers.create(formData);
      }
      navigate('/customers');
    } catch (error) {
      console.error('Failed to save customer:', error);
      alert('Failed to save customer');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">
          {id ? 'Edit Customer' : 'Add New Customer'}
        </h1>
        <p className="text-slate-500 dark:text-dark-400">Fill in the customer details below</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Customer Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="input w-full"
                placeholder="e.g., John Doe"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Phone</label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., 9876543210"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Email</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., customer@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">City</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., Mumbai"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Address</label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                rows="3"
                className="input w-full"
                placeholder="Full address"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">GST Number</label>
              <input
                type="text"
                name="gst_no"
                value={formData.gst_no}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., 27XXXXX1234X1ZX"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Credit Limit</label>
              <input
                type="number"
                step="0.01"
                name="credit_limit"
                value={formData.credit_limit}
                onChange={handleChange}
                className="input w-full"
                placeholder="0.00"
              />
            </div>

            {!id && (
              <div>
                <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Opening Balance</label>
                <input
                  type="number"
                  step="0.01"
                  name="opening_balance"
                  value={formData.opening_balance}
                  onChange={handleChange}
                  className="input w-full"
                  placeholder="0.00"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 pt-4 border-t border-slate-100 dark:border-white/10">
            <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2">
              <Save size={20} />
              {loading ? 'Saving...' : 'Save Customer'}
            </button>
            <button type="button" onClick={() => navigate('/customers')} className="btn-secondary flex items-center gap-2">
              <X size={20} />
              Cancel
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
