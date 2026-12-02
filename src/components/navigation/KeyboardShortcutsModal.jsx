import React, { useEffect } from 'react';

export default function KeyboardShortcutsModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const SHORTCUT_GROUPS = [
    {
      category: 'Navigation',
      shortcuts: [
        { keys: ['G', 'D'], description: 'Go to Dashboard' },
        { keys: ['G', 'R'], description: 'Go to Reports' },
        { keys: ['G', 'I'], description: 'Go to Inventory' },
        { keys: ['G', 'P'], description: 'Switch to POS Counter' },
        { keys: ['G', 'S'], description: 'Go to Settings' },
      ],
    },
    {
      category: 'POS & Billing',
      shortcuts: [
        { keys: ['F2'], description: 'Start New Order' },
        { keys: ['F3'], description: 'Focus Product Search' },
        { keys: ['F4'], description: 'Park / Hold Current Bill' },
        { keys: ['F8'], description: 'Quick Cash Checkout' },
        { keys: ['Ctrl', 'P'], description: 'Reprint Last Receipt' },
      ],
    },
    {
      category: 'Search & AI Assistant',
      shortcuts: [
        { keys: ['Ctrl', 'K'], description: 'Open Global Search' },
        { keys: ['Alt', 'A'], description: 'Ask Lio AI Insights' },
        { keys: ['/'], description: 'Quick Filter Table Rows' },
      ],
    },
    {
      category: 'General Actions',
      shortcuts: [
        { keys: ['Esc'], description: 'Close Modal or Cancel Drawer' },
        { keys: ['Ctrl', 'Shift', 'L'], description: 'Toggle Dark / Light Mode' },
        { keys: ['?'], description: 'Open Keyboard Shortcuts' },
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold text-sm">
              ⌨
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Keyboard Shortcuts</h2>
              <p className="text-xs text-slate-500">Accelerate your daily POS & management workflow</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Shortcuts Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.category} className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {group.category}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {group.shortcuts.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-xs text-slate-700 font-medium">{item.description}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, ki) => (
                        <kbd
                          key={ki}
                          className="px-2 py-0.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded shadow-2xs font-mono"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-500">
          <span>
            Press <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px]">Esc</kbd> anytime to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
