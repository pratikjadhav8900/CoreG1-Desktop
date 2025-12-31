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
    { category: 'Navigation', items: [
      { keys: ['F2'], description: 'New Sale' },
      { keys: ['F3'], description: 'Search Products' },
      { keys: ['F4'], description: 'Add Customer' },
      { keys: ['F5'], description: 'Refresh Page' },
      { keys: ['F1'], description: 'Show This Help' },
    ]},
    { category: 'Actions', items: [
      { keys: ['Ctrl', 'P'], description: 'Print Invoice' },
      { keys: ['Ctrl', 'S'], description: 'Save' },
      { keys: ['Ctrl', 'N'], description: 'New Sale' },
      { keys: ['Esc'], description: 'Close/Cancel' },
    ]},
  ];

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative glass rounded-2xl p-6 w-full max-w-2xl max-h-[80vh] overflow-auto custom-scrollbar"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-500/20 rounded-lg">
                <Keyboard className="w-6 h-6 text-primary-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-dark-50">Keyboard Shortcuts</h2>
                <p className="text-dark-400 text-sm">Quick access to common actions</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Shortcuts List */}
          <div className="space-y-6">
            {shortcuts.map((category) => (
              <div key={category.category}>
                <h3 className="text-lg font-semibold text-dark-200 mb-3">
                  {category.category}
                </h3>
                <div className="space-y-2">
                  {category.items.map((shortcut, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 glass-hover rounded-lg"
                    >
                      <span className="text-dark-100">{shortcut.description}</span>
                      <div className="flex items-center gap-1">
                        {shortcut.keys.map((key, keyIndex) => (
                          <span key={keyIndex} className="flex items-center gap-1">
                            <kbd className="px-3 py-1.5 bg-dark-800 border border-white/20 rounded-lg text-sm font-mono text-dark-100 shadow-lg">
                              {key}
                            </kbd>
                            {keyIndex < shortcut.keys.length - 1 && (
                              <span className="text-dark-400">+</span>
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
          <div className="mt-6 pt-4 border-t border-white/10">
            <p className="text-dark-400 text-sm text-center">
              Press <kbd className="px-2 py-1 bg-dark-800 border border-white/20 rounded text-xs font-mono">F1</kbd> anytime to show this help
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
