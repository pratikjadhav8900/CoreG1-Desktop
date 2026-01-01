import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Settings as SettingsIcon, Save, Building2, Mail, Phone, FileText, Key as KeyIcon, CheckCircle, Copy } from 'lucide-react';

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

  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    avatar: null
  });

  const [password, setPassword] = useState({
    current: '',
    new: '',
    confirm: ''
  });

  useEffect(() => {
    loadProfile();
    loadLicenseInfo();
  }, []);

  // License State
  const [licenseStatus, setLicenseStatus] = useState(null);
  const [hardwareID, setHardwareID] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [activating, setActivating] = useState(false);

  const loadLicenseInfo = async () => {
    try {
        const status = await window.electronAPI.license.check();
        setLicenseStatus(status);
        
        const hwid = await window.electronAPI.license.getHardwareID();
        setHardwareID(hwid);
    } catch (error) {
        console.error('Failed to load license info:', error);
    }
  };

  const handleActivate = async () => {
    if (!licenseKey.trim()) return;
    
    setActivating(true);
    try {
        const result = await window.electronAPI.license.activate(licenseKey.trim());
        if (result.success) {
            alert('License activated successfully!');
            setLicenseKey('');
            loadLicenseInfo(); // Refresh status
        } else {
            alert('Activation failed: ' + result.message);
        }
    } catch (error) {
        console.error('Activation error:', error);
        alert('An error occurred during activation');
    } finally {
        setActivating(false);
    }
  };

  const handleCopyHWID = () => {
    navigator.clipboard.writeText(hardwareID);
    alert('Hardware ID copied to clipboard!');
  };

  const loadProfile = async () => {
    try {
      const data = await window.electronAPI.users.getProfile();
      if (data) {
        setProfile({
          fullName: data.full_name || '',
          email: data.email || '',
          phone: data.phone || '',
          avatar: data.profile_picture
        });
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const handleProfileUpdate = async () => {
    try {
      setSaving(true);
      await window.electronAPI.users.updateProfile(profile);
      alert('Profile updated successfully!');
      // Force reload to update header (could use context for better UX)
      window.location.reload(); 
    } catch (error) {
      console.error('Failed to update profile:', error);
      alert('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async () => {
    try {
      const result = await window.electronAPI.file.selectFile({
        properties: ['openFile'],
        filters: [{ name: 'Images', extensions: ['jpg', 'png', 'jpeg'] }]
      });

      if (!result.canceled && result.filePaths.length > 0) {
        const uploadResult = await window.electronAPI.users.uploadAvatar(result.filePaths[0]);
        if (uploadResult.success) {
            setProfile(prev => ({ ...prev, avatar: uploadResult.path }));
            // Force reload to see change immediately
            window.location.reload();
        }
      }
    } catch (error) {
      console.error('Avatar upload failed:', error);
    }
  };

  const handleChangePassword = async () => {
    if (password.new !== password.confirm) {
        alert('New passwords do not match!');
        return;
    }
    if (password.new.length < 6) {
        alert('Password must be at least 6 characters long');
        return;
    }

    try {
        setSaving(true);
        const result = await window.electronAPI.users.changePassword(password.current, password.new);
        if (result.success) {
            alert('Password changed successfully!');
            setPassword({ current: '', new: '', confirm: '' });
        } else {
            alert(result.message || 'Failed to change password');
        }
    } catch (error) {
        console.error('Password change failed:', error);
        alert('An error occurred');
    } finally {
        setSaving(false);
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



      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Profile */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-lg bg-gradient-to-r from-purple-600 to-purple-700">
              <SettingsIcon size={24} className="text-white" />
            </div>
            <h3 className="text-lg font-semibold text-white">User Profile</h3>
          </div>

          <div className="space-y-6">
             {/* Avatar */}
             <div className="flex items-center gap-6">
                <div 
                    onClick={handleAvatarUpload}
                    className="w-24 h-24 rounded-full bg-dark-800 border-2 border-dashed border-dark-600 flex items-center justify-center cursor-pointer hover:border-primary-500 overflow-hidden relative group"
                >
                    {profile.avatar ? (
                        <img src={`file://${profile.avatar}`} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                        <span className="text-4xl text-dark-400 group-hover:text-primary-500 transition-colors">A</span>
                    )}
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-xs text-white">Change</span>
                    </div>
                </div>
                <div>
                    <h4 className="font-medium text-white">Profile Photo</h4>
                    <p className="text-sm text-dark-400">Click to upload new photo</p>
                </div>
             </div>

             <div className="space-y-4">
                <div>
                   <label className="block text-sm font-medium text-dark-200 mb-2">Full Name</label>
                   <input
                     type="text"
                     value={profile.fullName}
                     onChange={(e) => setProfile({...profile, fullName: e.target.value})}
                     className="input w-full"
                     placeholder="Administrator"
                   />
                </div>
                <div>
                   <label className="block text-sm font-medium text-dark-200 mb-2">Email (Display Only)</label>
                   <input
                     type="email"
                     value={profile.email}
                     onChange={(e) => setProfile({...profile, email: e.target.value})}
                     className="input w-full"
                     placeholder="admin@coreg1.com"
                   />
                </div>
                <div>
                   <label className="block text-sm font-medium text-dark-200 mb-2">Phone (Display Only)</label>
                   <input
                     type="tel"
                     value={profile.phone}
                     onChange={(e) => setProfile({...profile, phone: e.target.value})}
                     className="input w-full"
                     placeholder="+91 0000000000"
                   />
                </div>
                <div className="flex justify-end">
                    <button onClick={handleProfileUpdate} disabled={saving} className="btn-primary">
                        Update Profile
                    </button>
                </div>
             </div>
          </div>
        </motion.div>

        {/* Security / Password */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-lg bg-gradient-to-r from-red-600 to-red-700">
              <SettingsIcon size={24} className="text-white" />
            </div>
            <h3 className="text-lg font-semibold text-white">Security</h3>
          </div>

          <div className="space-y-4">
             <div>
               <label className="block text-sm font-medium text-dark-200 mb-2">Current Password</label>
               <input
                 type="password"
                 value={password.current}
                 onChange={(e) => setPassword({...password, current: e.target.value})}
                 className="input w-full"
                 placeholder="••••••••"
               />
             </div>
             <div>
               <label className="block text-sm font-medium text-dark-200 mb-2">New Password</label>
               <input
                 type="password"
                 value={password.new}
                 onChange={(e) => setPassword({...password, new: e.target.value})}
                 className="input w-full"
                 placeholder="••••••••"
               />
             </div>
             <div>
               <label className="block text-sm font-medium text-dark-200 mb-2">Confirm Password</label>
               <input
                 type="password"
                 value={password.confirm}
                 onChange={(e) => setPassword({...password, confirm: e.target.value})}
                 className="input w-full"
                 placeholder="••••••••"
               />
             </div>
             
             <div className="pt-4 flex justify-end">
                <button onClick={handleChangePassword} disabled={saving} className="btn-secondary text-red-400 hover:text-red-300 border-red-500/50 hover:border-red-500 hover:bg-red-500/10">
                    Change Password
                </button>
             </div>
          </div>
        </motion.div>



      </div>

      {/* License Section */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card">
         <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600">
              <KeyIcon size={24} className="text-white" />
            </div>
            <div>
                <h3 className="text-lg font-semibold text-white">License & Activation</h3>
                <p className="text-sm text-dark-400">Manage your software license</p>
            </div>
            <div className="ml-auto">
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${licenseStatus?.licensed ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                    {licenseStatus?.message || 'Checking...'}
                </span>
            </div>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
                <div>
                   <label className="block text-sm font-medium text-dark-200 mb-2">Hardware ID</label>
                   <div className="flex gap-2">
                       <input 
                         type="text" 
                         value={hardwareID} 
                         readOnly 
                         className="input flex-1 bg-dark-900 font-mono text-xs" 
                       />
                       <button onClick={handleCopyHWID} className="p-2 hover:bg-dark-700 rounded-lg transition-colors text-dark-300">
                           <Copy size={20} />
                       </button>
                   </div>
                   <p className="text-xs text-dark-500 mt-1">Please send this ID to support to get your license key.</p>
                </div>
            </div>

            <div className="space-y-4">
               <div>
                  <label className="block text-sm font-medium text-dark-200 mb-2">Enter License Key</label>
                  <input
                    type="text"
                    value={licenseKey}
                    onChange={(e) => setLicenseKey(e.target.value)}
                    className="input w-full font-mono uppercase"
                    placeholder="COREG1-XXXX-XXXX-XXXX-XXXX"
                  />
               </div>
               <div className="flex justify-end">
                   <button 
                     onClick={handleActivate} 
                     disabled={activating || !licenseKey} 
                     className="btn-primary flex items-center gap-2 bg-amber-600 hover:bg-amber-500 border-none"
                   >
                       {activating ? 'Activating...' : 'Activate License'}
                       <CheckCircle size={18} />
                   </button>
               </div>
            </div>
         </div>
      </motion.div>

      <div className="flex justify-end pt-6 border-t border-white/10">
      {/* Footer Actions or Global Save if needed */}
      </div>

      {/* Save Settings Button (Existing) */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex justify-between items-center bg-dark-800/50 p-4 rounded-lg border border-white/5">
        <div>
            <h4 className="text-white font-medium">App Configuration</h4>
            <p className="text-sm text-dark-400">Save company details & app preferences</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
          <Save size={20} />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </motion.div>
    </div>
  );
}
