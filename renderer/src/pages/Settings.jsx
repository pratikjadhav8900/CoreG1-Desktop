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
    expiry_alert_days: '30',
    monthlySalesTarget: '100000',
    yearlySalesTarget: '1200000'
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
        
        const hwid = await window.electronAPI.license.getRawHardwareID();
        setHardwareID(hwid || 'N/A');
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
            <SettingsIcon size={18} className="text-blue-400" />
            System Settings
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Configure corporate identity, thresholds, targets, and security profile</p>
        </div>
        <button 
          onClick={handleSave} 
          disabled={saving} 
          className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Save size={14} />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Company Information */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
          <div className="flex items-center gap-2 mb-3 pb-1 border-b border-white/5">
            <Building2 size={16} className="text-primary-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">Company Identity</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Company Name</label>
              <input
                type="text"
                name="company_name"
                value={settings.company_name}
                onChange={handleChange}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold"
                placeholder="CoreG1 Store"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Company Address</label>
              <textarea
                name="company_address"
                value={settings.company_address}
                onChange={handleChange}
                rows="2"
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
                placeholder="Full address"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Phone</label>
                <input
                  type="tel"
                  name="company_phone"
                  value={settings.company_phone}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
                  placeholder="+91 1234567890"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Email</label>
                <input
                  type="email"
                  name="company_email"
                  value={settings.company_email}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
                  placeholder="info@coreg1.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">GSTIN Number</label>
              <input
                type="text"
                name="company_gst"
                value={settings.company_gst}
                onChange={handleChange}
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono uppercase"
                placeholder="27AAAAA0000A1Z5"
              />
            </div>
          </div>
        </motion.div>

        {/* Application Settings */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card p-4">
          <div className="flex items-center gap-2 mb-3 pb-1 border-b border-white/5">
            <SettingsIcon size={16} className="text-primary-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">App Preferences</h3>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Invoice Prefix</label>
                <input
                  type="text"
                  name="invoice_prefix"
                  value={settings.invoice_prefix}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold"
                  placeholder="INV"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Currency Symbol</label>
                <input
                  type="text"
                  name="currency_symbol"
                  value={settings.currency_symbol}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold text-center"
                  placeholder="₹"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Low Stock Watch (days)</label>
                <input
                  type="number"
                  name="low_stock_days"
                  value={settings.low_stock_days}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
                  placeholder="30"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Expiry Alert (days before)</label>
                <input
                  type="number"
                  name="expiry_alert_days"
                  value={settings.expiry_alert_days}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
                  placeholder="30"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Monthly Sales Target (₹)</label>
                <input
                  type="number"
                  name="monthlySalesTarget"
                  value={settings.monthlySalesTarget || '100000'}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
                  placeholder="100000"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Yearly Sales Target (₹)</label>
                <input
                  type="number"
                  name="yearlySalesTarget"
                  value={settings.yearlySalesTarget || '1200000'}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
                  placeholder="1200000"
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* User Profile */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-4">
          <div className="flex items-center gap-2 mb-3 pb-1 border-b border-white/5">
            <SettingsIcon size={16} className="text-primary-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">User Profile</h3>
          </div>

          <div className="space-y-4">
             {/* Avatar */}
             <div className="flex items-center gap-4">
                <div 
                    onClick={handleAvatarUpload}
                    className="w-16 h-16 rounded-full bg-dark-900 border border-dashed border-white/10 flex items-center justify-center cursor-pointer hover:border-primary-500 overflow-hidden relative group"
                >
                    {profile.avatar ? (
                        <img src={`file://${profile.avatar}`} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                        <span className="text-2xl text-dark-400 group-hover:text-primary-500 transition-colors">
                            {profile.fullName ? profile.fullName.charAt(0).toUpperCase() : 'A'}
                        </span>
                    )}
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-[9px] text-white uppercase font-bold">Change</span>
                    </div>
                </div>
                <div>
                    <h4 className="font-bold text-white text-xs">Profile Photo</h4>
                    <p className="text-[10px] text-dark-400">Click to upload new square photo</p>
                </div>
             </div>

             <div className="space-y-3">
                <div>
                   <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Full Name</label>
                   <input
                     type="text"
                     value={profile.fullName}
                     onChange={(e) => setProfile({...profile, fullName: e.target.value})}
                     className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold"
                     placeholder="Administrator"
                   />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                     <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Email (Display Only)</label>
                     <input
                       type="email"
                       value={profile.email}
                       onChange={(e) => setProfile({...profile, email: e.target.value})}
                       className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
                       placeholder="admin@coreg1.com"
                     />
                  </div>
                  <div>
                     <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Phone (Display Only)</label>
                     <input
                       type="tel"
                       value={profile.phone}
                       onChange={(e) => setProfile({...profile, phone: e.target.value})}
                       className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono"
                       placeholder="+91 0000000000"
                     />
                  </div>
                </div>
                <div className="flex justify-end">
                    <button 
                      onClick={handleProfileUpdate} 
                      disabled={saving} 
                      className="btn-primary py-1.5 px-3 text-xs font-semibold"
                    >
                      Update Profile
                    </button>
                </div>
             </div>
          </div>
        </motion.div>

        {/* Security / Password */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="card p-4">
          <div className="flex items-center gap-2 mb-3 pb-1 border-b border-white/5">
            <SettingsIcon size={16} className="text-primary-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">Security</h3>
          </div>

          <div className="space-y-3">
             <div>
               <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Current Password</label>
               <input
                 type="password"
                 value={password.current}
                 onChange={(e) => setPassword({...password, current: e.target.value})}
                 className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
                 placeholder="••••••••"
               />
             </div>
             <div>
               <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">New Password</label>
               <input
                 type="password"
                 value={password.new}
                 onChange={(e) => setPassword({...password, new: e.target.value})}
                 className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
                 placeholder="••••••••"
               />
             </div>
             <div>
               <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Confirm Password</label>
               <input
                 type="password"
                 value={password.confirm}
                 onChange={(e) => setPassword({...password, confirm: e.target.value})}
                 className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
                 placeholder="••••••••"
               />
             </div>
             
             <div className="pt-2 flex justify-end">
                <button 
                  onClick={handleChangePassword} 
                  disabled={saving} 
                  className="btn-secondary py-1.5 px-3 text-xs border-red-500/20 text-red-400 hover:bg-red-500/10 font-bold"
                >
                  Change Password
                </button>
             </div>
          </div>
        </motion.div>
      </div>

      {/* License Section */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-4">
         <div className="flex items-center gap-2 mb-3 pb-1 border-b border-white/5">
            <KeyIcon size={16} className="text-primary-400" />
            <h3 className="text-xs font-black text-white uppercase tracking-wider">License &amp; Activation</h3>
            <div className="ml-auto">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${licenseStatus?.licensed ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                    {licenseStatus?.message || 'Checking...'}
                </span>
            </div>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
                <div>
                   <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Hardware ID</label>
                   <div className="flex gap-2">
                       <input 
                         type="text" 
                         value={hardwareID} 
                         readOnly 
                         className="input py-1.5 px-3 text-xs flex-1 bg-dark-900 border-white/10 text-slate-300 font-mono"
                       />
                       <button onClick={handleCopyHWID} className="p-1.5 hover:bg-white/10 rounded transition-colors text-dark-300">
                           <Copy size={16} />
                       </button>
                   </div>
                   <p className="text-[9px] text-dark-500 mt-1">Please provide this unique ID to support to request activation key.</p>
                </div>
            </div>

            <div className="space-y-3">
               <div>
                  <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">License Activation Key</label>
                  <input
                    type="text"
                    value={licenseStatus?.licensed ? '••••-••••-••••-••••' : licenseKey}
                    onChange={(e) => setLicenseKey(e.target.value)}
                    disabled={licenseStatus?.licensed}
                    className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono uppercase disabled:opacity-50"
                    placeholder="COREG1-XXXX-XXXX-XXXX"
                  />
               </div>
               <div className="flex justify-end">
                   <button 
                     onClick={handleActivate} 
                     disabled={activating || !licenseKey || licenseStatus?.licensed} 
                     className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 border-none disabled:opacity-50 text-xs font-bold shadow-lg shadow-amber-900/25"
                   >
                       <span>{licenseStatus?.licensed ? 'Activated' : activating ? 'Activating...' : 'Activate License'}</span>
                       <CheckCircle size={14} />
                   </button>
               </div>
            </div>
         </div>
      </motion.div>
    </div>
  );
}
