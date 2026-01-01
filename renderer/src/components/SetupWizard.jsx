import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Lock, ArrowRight, Check, Upload, Shield } from 'lucide-react';

export default function SetupWizard({ onComplete }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    avatar: null
  });
  const [password, setPassword] = useState({
    new: '',
    confirm: ''
  });

  const handleAvatarUpload = async () => {
    try {
      const result = await window.electronAPI.file.selectFile({
        properties: ['openFile'],
        filters: [{ name: 'Images', extensions: ['jpg', 'png', 'jpeg'] }]
      });

      if (!result.canceled && result.filePaths.length > 0) {
        setProfile(prev => ({ ...prev, avatar: result.filePaths[0] })); // Store temp path for display
        // We'll upload formally on save, or upload now and store path. 
        // For simplicity, let's assume we upload immediately like Settings page.
        const uploadResult = await window.electronAPI.users.uploadAvatar(result.filePaths[0]);
        if (uploadResult.success) {
            setProfile(prev => ({ ...prev, avatar: uploadResult.path }));
        }
      }
    } catch (error) {
      console.error('Avatar upload failed:', error);
    }
  };

  const handleNext = () => {
    if (step === 1) {
        if (!profile.fullName) {
            alert('Please enter your full name');
            return;
        }
        setStep(2);
    }
  };

  const handleFinish = async () => {
    if (password.new.length < 6) {
        alert('Password must be at least 6 characters long');
        return;
    }
    if (password.new !== password.confirm) {
        alert('Passwords do not match');
        return;
    }

    try {
        setLoading(true);
        
        // 1. Update Profile
        await window.electronAPI.users.updateProfile(profile);

        // 2. Change Password (assuming current is admin123 as this is setup wizard)
        const pwResult = await window.electronAPI.users.changePassword('admin123', password.new);
        
        if (!pwResult.success) {
            alert('Failed to update password: ' + pwResult.message);
            setLoading(false);
            return;
        }

        // 3. Complete
        if (onComplete) onComplete();

    } catch (error) {
        console.error('Setup failed:', error);
        alert('Setup failed. Please try again.');
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-dark-900 flex items-center justify-center p-6">
        <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg bg-dark-800 rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
        >
            {/* Header */}
            <div className="p-8 bg-gradient-to-br from-primary-900/50 to-dark-800 border-b border-white/5">
                <h1 className="text-3xl font-bold text-white mb-2">Welcome to CoreG1</h1>
                <p className="text-dark-300">Let's get your account set up properly.</p>
                
                {/* Steps Indicator */}
                <div className="flex items-center gap-2 mt-6">
                    <div className={`h-2 flex-1 rounded-full transition-colors ${step >= 1 ? 'bg-primary-500' : 'bg-dark-600'}`} />
                    <div className={`h-2 flex-1 rounded-full transition-colors ${step >= 2 ? 'bg-primary-500' : 'bg-dark-600'}`} />
                </div>
            </div>

            <div className="p-8">
                {step === 1 && (
                    <motion.div initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="space-y-6">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="p-3 bg-primary-500/20 rounded-xl text-primary-500">
                                <User size={28} />
                            </div>
                            <div>
                                <h2 className="text-xl font-semibold text-white">Your Profile</h2>
                                <p className="text-sm text-dark-400">Tell us who you are</p>
                            </div>
                        </div>

                        {/* Avatar */}
                        <div className="flex justify-center mb-6">
                            <div 
                                onClick={handleAvatarUpload}
                                className="w-24 h-24 rounded-full bg-dark-700 border-2 border-dashed border-dark-500 flex items-center justify-center cursor-pointer hover:border-primary-500 transition-colors overflow-hidden group relative"
                            >
                                {profile.avatar ? (
                                    <img src={`file://${profile.avatar}`} alt="Avatar" className="w-full h-full object-cover" />
                                ) : (
                                    <Upload className="text-dark-400 group-hover:text-white" />
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                    <span className="text-xs text-white">Upload</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-dark-300 mb-1">Full Name</label>
                                <input 
                                    type="text" 
                                    className="input w-full"
                                    value={profile.fullName}
                                    onChange={e => setProfile({...profile, fullName: e.target.value})}
                                    placeholder="e.g. Dr. Pratik Jadhav"
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-dark-300 mb-1">Email <span className="text-xs text-dark-500">(Optional)</span></label>
                                <input 
                                    type="email" 
                                    className="input w-full"
                                    value={profile.email}
                                    onChange={e => setProfile({...profile, email: e.target.value})}
                                    placeholder="your@email.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-dark-300 mb-1">Phone <span className="text-xs text-dark-500">(Optional)</span></label>
                                <input 
                                    type="tel" 
                                    className="input w-full"
                                    value={profile.phone}
                                    onChange={e => setProfile({...profile, phone: e.target.value})}
                                    placeholder="+91..."
                                />
                            </div>
                        </div>

                        <div className="pt-4 flex justify-end">
                            <button onClick={handleNext} className="btn-primary flex items-center gap-2">
                                Next Step <ArrowRight size={18} />
                            </button>
                        </div>
                    </motion.div>
                )}

                {step === 2 && (
                    <motion.div initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="space-y-6">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="p-3 bg-red-500/20 rounded-xl text-red-500">
                                <Shield size={28} />
                            </div>
                            <div>
                                <h2 className="text-xl font-semibold text-white">Secure Your Account</h2>
                                <p className="text-sm text-dark-400">Set a strong password</p>
                            </div>
                        </div>

                        {/* Password Fields */}
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-dark-300 mb-1">New Password</label>
                                <input 
                                    type="password" 
                                    className="input w-full"
                                    value={password.new}
                                    onChange={e => setPassword({...password, new: e.target.value})}
                                    placeholder="Min 6 characters"
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-dark-300 mb-1">Confirm Password</label>
                                <input 
                                    type="password" 
                                    className="input w-full"
                                    value={password.confirm}
                                    onChange={e => setPassword({...password, confirm: e.target.value})}
                                    placeholder="Re-enter password"
                                />
                            </div>
                        </div>

                        <div className="pt-6 flex justify-between items-center">
                            <button onClick={() => setStep(1)} className="text-dark-400 hover:text-white transition-colors">
                                Back
                            </button>
                            <button onClick={handleFinish} disabled={loading} className="btn-primary flex items-center gap-2 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 border-none">
                                {loading ? 'Setting up...' : 'Get Started'}
                                {!loading && <Check size={18} />}
                            </button>
                        </div>
                    </motion.div>
                )}
            </div>
        </motion.div>
    </div>
  );
}
