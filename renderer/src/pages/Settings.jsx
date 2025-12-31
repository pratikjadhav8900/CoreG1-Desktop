import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Settings as SettingsIcon, Save, Building2, Mail, Phone, FileText } from 'lucide-react';

export default function Settings() {
  const [settings, setSettings] = useState({
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    company_gst: '',
    invoice_prefix: 'INV',
    currency_symbol: '₹',
    low_stock_days: '30',
    expiry_alert_days: '30'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await window.electronAPI.settings.getAll();
      if (data) {
        setSettings({ ...settings, ...data });
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      for (const [key, value] of Object.entries(settings)) {
        await window.electronAPI.settings.set(key, value);
      }
      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Failed to save settings:', error);
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e) => {
    setSettings({
      ...settings,
      [e.target.name]: e.target.value
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">Settings</h1>
        <p className="text-dark-400">Configure application settings</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Information */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-lg bg-gradient-to-r from-primary-600 to-primary-700">
              <Building2 size={24} className="text-white" />
            </div>
            <h3 className="text-lg font-semibold text-white">Company Information</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Company Name</label>
              <input
                type="text"
                name="company_name"
                value={settings.company_name}
                onChange={handleChange}
                className="input w-full"
                placeholder="CoreG1"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Address</label>
              <textarea
                name="company_address"
                value={settings.company_address}
                onChange={handleChange}
                rows="3"
                className="input w-full"
                placeholder="Company address"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Phone</label>
              <input
                type="tel"
                name="company_phone"
                value={settings.company_phone}
                onChange={handleChange}
                className="input w-full"
                placeholder="+91 1234567890"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Email</label>
              <input
                type="email"
                name="company_email"
                value={settings.company_email}
                onChange={handleChange}
                className="input w-full"
                placeholder="info@davaw.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">GST Number</label>
              <input
                type="text"
                name="company_gst"
                value={settings.company_gst}
                onChange={handleChange}
                className="input w-full"
                placeholder="27XXXXX1234X1ZX"
              />
            </div>
          </div>
        </motion.div>

        {/* Application Settings */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-lg bg-gradient-to-r from-cyan-600 to-cyan-700">
              <SettingsIcon size={24} className="text-white" />
            </div>
            <h3 className="text-lg font-semibold text-white">Application Settings</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Invoice Prefix</label>
              <input
                type="text"
                name="invoice_prefix"
                value={settings.invoice_prefix}
                onChange={handleChange}
                className="input w-full"
                placeholder="INV"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Currency Symbol</label>
              <input
                type="text"
                name="currency_symbol"
                value={settings.currency_symbol}
                onChange={handleChange}
                className="input w-full"
                placeholder="₹"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Low Stock Alert (days)</label>
              <input
                type="number"
                name="low_stock_days"
                value={settings.low_stock_days}
                onChange={handleChange}
                className="input w-full"
                placeholder="30"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">Expiry Alert (days before)</label>
              <input
                type="number"
                name="expiry_alert_days"
                value={settings.expiry_alert_days}
                onChange={handleChange}
                className="input w-full"
                placeholder="30"
              />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Save Button */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex justify-end">
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
          <Save size={20} />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </motion.div>
    </div>
  );
}
