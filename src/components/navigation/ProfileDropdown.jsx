import React, { useEffect, useRef, useState } from 'react';

export default function ProfileDropdown({
  isOpen,
  onClose,
  user = {},
  onNavigate,
  onOpenShortcuts,
  onSwitchToPOS,
  onLogout,
  isDarkMode = false,
  onToggleTheme,
}) {
  const dropdownRef = useRef(null);
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    return localStorage.getItem('pos_language') || 'English';
  });

  // Close on Click Outside & Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        onClose();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    localStorage.setItem('pos_language', lang);
  };

  const userName = user?.name || 'Store Administrator';
  const userEmail = user?.email || 'admin@posplatform.com';
  const userRole = (user?.role || 'admin').toUpperCase();
  const avatarUrl = user?.avatar || '';

  // Get Initials for fallback avatar
  const initials = userName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'AD';

  return (
    <div
      ref={dropdownRef}
      className={`absolute right-0 top-full mt-2 w-80 rounded-xl shadow-2xl border transition-all duration-150 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 ${
        isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
      }`}
    >
      {/* SECTION A: USER INFORMATION */}
      <div className={`p-4 border-b ${isDarkMode ? 'border-slate-800 bg-slate-800/40' : 'border-slate-100 bg-slate-50/70'}`}>
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName}
                className="h-11 w-11 rounded-full object-cover border-2 border-orange-500 shadow-xs"
              />
            ) : (
              <div className="h-11 w-11 rounded-full bg-linear-to-tr from-orange-500 to-amber-500 text-white font-bold text-sm flex items-center justify-center shadow-xs">
                {initials}
              </div>
            )}
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <h3 className={`text-sm font-bold truncate ${isDarkMode ? 'text-white' : 'text-slate-900'}`} title={userName}>
                {userName}
              </h3>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 shrink-0">
                {userRole === 'SUPERADMIN' ? 'OWNER' : userRole}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5" title={userEmail}>
              {userEmail}
            </p>
          </div>
        </div>
      </div>

      {/* SECTION B: CURRENT SUBSCRIPTION */}
      <div className={`px-4 py-3 border-b ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`text-xs font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Professional Plan</span>
              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                Active
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Renews automatically in 28 days</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('billing', null, '/billing');
            }}
            className="text-xs font-semibold px-2.5 py-1 rounded-md text-orange-600 bg-orange-50 hover:bg-orange-100 transition-colors cursor-pointer"
          >
            Manage
          </button>
        </div>
      </div>

      {/* Scrollable Items Container */}
      <div className="py-1 max-h-[360px] overflow-y-auto">
        {/* SECTION C: ACCOUNT MENU */}
        <div className="px-2 py-1">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Account
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('profile', null, '/profile');
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span>My Profile</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('settings', null, '/settings');
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('billing', null, '/billing');
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            <span>Billing &amp; Subscription</span>
          </button>
        </div>

        {/* SECTION D: SUPPORT MENU */}
        <div className={`px-2 py-1 border-t ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Support &amp; Tools
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('help', null, '/help');
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Help Center</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (onOpenShortcuts) onOpenShortcuts();
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span>Keyboard Shortcuts</span>
            </div>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-mono">?</kbd>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNavigate) onNavigate('support', null, '/support');
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <span>Contact Support</span>
          </button>

          {onSwitchToPOS && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToPOS();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer text-orange-600 ${
                isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-orange-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>Switch to Classic Backoffice</span>
              </div>
              <span className="text-[10px] font-bold">POS</span>
            </button>
          )}
        </div>

        {/* SECTION E: PREFERENCES */}
        <div className={`px-4 py-2.5 border-t space-y-2 ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Preferences
          </div>

          {/* Theme Toggle */}
          <div className="flex items-center justify-between">
            <span className={`text-xs ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>Appearance</span>
            <button
              type="button"
              onClick={onToggleTheme}
              className={`px-2.5 py-1 text-xs rounded-md font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-800 border-slate-700 text-amber-400'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isDarkMode ? (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                  <span>Light</span>
                </>
              )}
            </button>
          </div>

          {/* Language Selector */}
          <div className="flex items-center justify-between">
            <span className={`text-xs ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>Language</span>
            <select
              value={selectedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="text-xs px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-orange-500 cursor-pointer"
            >
              <option value="English">English</option>
              <option value="Arabic">العربية (Arabic)</option>
              <option value="Hindi">हिन्दी (Hindi)</option>
              <option value="Spanish">Español (Spanish)</option>
            </select>
          </div>
        </div>
      </div>

      {/* SECTION F: ACCOUNT ACTION (SIGN OUT) */}
      <div className={`p-2 border-t ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50'}`}>
        <button
          type="button"
          onClick={() => {
            onClose();
            if (onLogout) onLogout();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
