import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, User, Phone, Mail, MapPin, FileText, CreditCard } from 'lucide-react';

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
    food_license_no: '',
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

    if (!formData.name || !formData.name.trim()) {
      alert('Customer Name is required');
      return;
    }
    if (formData.phone && !/^[0-9+\s\-]{7,15}$/.test(formData.phone.trim())) {
      alert('Please enter a valid phone number (7 to 15 digits)');
      return;
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      alert('Please enter a valid email address');
      return;
    }
    if (formData.gst_no && formData.gst_no.trim().length > 0 && formData.gst_no.trim().length !== 15) {
      alert('GST Number must be 15 characters long if provided');
      return;
    }
    if (formData.credit_limit !== '' && (isNaN(formData.credit_limit) || parseFloat(formData.credit_limit) < 0)) {
      alert('Credit Limit must be a non-negative number');
      return;
    }
    if (formData.opening_balance !== '' && (isNaN(formData.opening_balance) || parseFloat(formData.opening_balance) < 0)) {
      alert('Opening Balance must be a non-negative number');
      return;
    }

    setLoading(true);

    try {
      const dataToSave = {
        ...formData,
        name: formData.name.trim(),
        phone: formData.phone ? formData.phone.trim() : '',
        email: formData.email ? formData.email.trim() : '',
        gst_no: formData.gst_no ? formData.gst_no.trim().toUpperCase() : '',
        food_license_no: formData.food_license_no ? formData.food_license_no.trim() : ''
      };

      if (id) {
        await window.electronAPI.customers.update(parseInt(id), dataToSave);
      } else {
        await window.electronAPI.customers.create(dataToSave);
      }
      navigate('/customers');
    } catch (error) {
      console.error('Failed to save customer:', error);
      alert('Failed to save customer: ' + (error.message || error));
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
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">
            {id ? 'Edit Customer' : 'Add New Customer'}
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">
            {id ? 'Update customer account details' : 'Register a new customer profile and balance settings'}
          </p>
        </div>
        <div className="flex gap-2">
          <button 
            type="button" 
            onClick={() => navigate('/customers')} 
            className="btn-secondary py-1.5 px-3 shadow-sm flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
          >
            <X size={14} />
            Cancel
          </button>
          <button 
            type="button" 
            onClick={handleSubmit} 
            disabled={loading} 
            className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold"
          >
            <Save size={14} />
            {loading ? 'Saving...' : (id ? 'Update Customer' : 'Save Customer')}
          </button>
        </div>
      </div>

      {/* Form Card */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Section 1: Basic Information */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <User size={13} className="text-primary-400" />
              Basic Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Customer Name *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="e.g., Apex Clinic"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500 font-mono"
                  placeholder="e.g., 9876543210"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="e.g., billing@customer.com"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  City
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="e.g., Mumbai"
                />
              </div>

              <div className="sm:col-span-2 md:col-span-2">
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Full Address
                </label>
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="Building, Street, Landmark, Area, PIN"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Tax & License Information */}
          <div className="pt-2">
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <FileText size={13} className="text-primary-400" />
              Tax &amp; Licensing Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  GST Number (GSTIN)
                </label>
                <input
                  type="text"
                  name="gst_no"
                  value={formData.gst_no}
                  onChange={handleChange}
                  maxLength={15}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono focus:border-primary-500 uppercase"
                  placeholder="e.g., 27AAAAA0000A1Z5"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Food License / FSSAI / Drug License
                </label>
                <input
                  type="text"
                  name="food_license_no"
                  value={formData.food_license_no || ''}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono focus:border-primary-500"
                  placeholder="e.g., 10012022000123"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Financial & Credit Terms */}
          <div className="pt-2">
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <CreditCard size={13} className="text-primary-400" />
              Credit &amp; Balance Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Credit Limit (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="credit_limit"
                  value={formData.credit_limit}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500 font-bold"
                  placeholder="0.00"
                />
              </div>

              {!id && (
                <div>
                  <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                    Opening Balance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="opening_balance"
                    value={formData.opening_balance}
                    onChange={handleChange}
                    className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500 font-bold"
                    placeholder="0.00"
                  />
                </div>
              )}
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
