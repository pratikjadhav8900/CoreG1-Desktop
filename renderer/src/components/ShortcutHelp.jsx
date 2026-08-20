import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Keyboard } from 'lucide-react';

export default function ShortcutHelp() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleShowHelp = () => setIsOpen(true);
    window.addEventListener('show-shortcuts-help', handleShowHelp);
    return () => window.removeEventListener('show-shortcuts-help', handleShowHelp);
  }, []);

  const shortcuts = [
    { category: 'Navigation Shortcuts', items: [
      { keys: ['F2'], description: 'New Sale Billing' },
      { keys: ['F3'], description: 'Search Catalog Products' },
      { keys: ['F4'], description: 'Add New Customer Profile' },
      { keys: ['F5'], description: 'Refresh Current Page' },
      { keys: ['F1'], description: 'Toggle Keymap Help' },
    ]},
    { category: 'Billing Workspace Actions', items: [
      { keys: ['Ctrl', 'P'], description: 'Print / Save Invoice Receipt' },
      { keys: ['Ctrl', 'S'], description: 'Save Transaction Order' },
      { keys: ['Ctrl', 'N'], description: 'Clear Cart / New Sale' },
      { keys: ['Esc'], description: 'Close / Cancel Modal Dialog' },
    ]},
  ];

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative bg-dark-800 border border-white/10 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-dark-800/95">
            <div className="flex items-center gap-2">
              <Keyboard className="w-5 h-5 text-blue-400" />
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">Keyboard Shortcuts</h2>
                <p className="text-dark-400 text-[10px]">POS billing workspace keymap controls</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-white/10 rounded text-dark-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Shortcuts List */}
          <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
            {shortcuts.map((category) => (
              <div key={category.category} className="space-y-1.5">
                <h3 className="text-[10px] font-bold text-dark-300 uppercase tracking-widest border-b border-white/5 pb-1">
                  {category.category}
                </h3>
                <div className="space-y-1">
                  {category.items.map((shortcut, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-2 rounded hover:bg-white/5 transition-colors"
                    >
                      <span className="text-xs text-slate-300">{shortcut.description}</span>
                      <div className="flex items-center gap-1.5">
                        {shortcut.keys.map((key, keyIndex) => (
                          <span key={keyIndex} className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-dark-900 border border-white/10 rounded text-[10px] font-mono font-bold text-white shadow">
                              {key}
                            </kbd>
                            {keyIndex < shortcut.keys.length - 1 && (
                              <span className="text-dark-400 text-xs">+</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="p-3 bg-dark-900/35 border-t border-white/10 text-center">
            <p className="text-dark-400 text-[10px]">
              Press <kbd className="px-1.5 py-0.5 bg-dark-900 border border-white/10 rounded text-[9px] font-mono font-bold text-white">F1</kbd> at any time to toggle this keymap reference
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
