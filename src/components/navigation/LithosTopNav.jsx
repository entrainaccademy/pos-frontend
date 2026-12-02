import React, { useState } from 'react';
import ProfileDropdown from './ProfileDropdown';

export default function LithosTopNav({
  user,
  activeTab = 'overview',
  onNavigateTab,
  onSwitchToPOS,
  onOpenAi,
  onOpenSearch,
  onOpenNotifications,
  onOpenShortcuts,
  onLogout,
  isDarkMode = false,
  onToggleTheme,
}) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const userName = user?.name || 'Administrator';
  const avatarUrl = user?.avatar || '';
  const initials = userName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'AD';

  const isDashboardActive =
    activeTab === 'overview' ||
    activeTab === 'dashboard' ||
    (typeof window !== 'undefined' &&
      (window.location.pathname === '/' || window.location.pathname === '/dashboard'));

  const isReportsActive =
    activeTab === 'reports' ||
    (typeof window !== 'undefined' && window.location.pathname === '/reports');

  return (
    <header
      className={`sticky top-0 z-40 flex items-center justify-between border-b px-4 sm:px-6 py-2.5 transition-colors duration-150 ${
        isDarkMode
          ? 'bg-slate-900 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200/80 text-slate-800 shadow-2xs'
      }`}
    >
      {/* ============================================================== */}
      {/* 1. LEFT: NEXPOS TEXT-ONLY WORDMARK LOGO                        */}
      {/* ============================================================== */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (onNavigateTab) onNavigateTab('overview', null, '/dashboard');
          }}
          className="flex items-center group cursor-pointer focus:outline-none"
          title="NexPOS Dashboard"
        >
          <span className="text-xl font-black tracking-tight leading-none select-none">
            <span className={isDarkMode ? 'text-white' : 'text-slate-900'}>Nex</span>
            <span className="text-orange-500">POS</span>
          </span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* 2. CENTER: PILL NAVIGATION (Dashboard, Reports, AI Insights)   */}
      {/* ============================================================== */}
      <nav
        className={`hidden md:flex items-center gap-1 p-1 rounded-full border ${
          isDarkMode
            ? 'bg-slate-800/90 border-slate-700'
            : 'bg-slate-100/90 border-slate-200/70'
        }`}
      >
        {/* Dashboard Tab */}
        <button
          type="button"
          onClick={() => {
            if (onNavigateTab) onNavigateTab('overview', null, '/dashboard');
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer relative ${
            isDashboardActive
              ? isDarkMode
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-900 shadow-xs'
              : isDarkMode
              ? 'text-slate-400 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>Dashboard</span>
          {isDashboardActive && (
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-3.5 h-0.5 bg-orange-500 rounded-full" />
          )}
        </button>

        {/* Reports Tab */}
        <button
          type="button"
          onClick={() => {
            if (onNavigateTab) onNavigateTab('reports', null, '/reports');
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer relative ${
            isReportsActive
              ? isDarkMode
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-900 shadow-xs'
              : isDarkMode
              ? 'text-slate-400 hover:text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>Reports</span>
          {isReportsActive && (
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-3.5 h-0.5 bg-orange-500 rounded-full" />
          )}
        </button>

        {/* AI Insights Tab */}
        <button
          type="button"
          onClick={onOpenAi}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            isDarkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>AI Insights</span>
          <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-pulse" />
        </button>
      </nav>

      {/* ============================================================== */}
      {/* 3. RIGHT: UTILITY ICONS & PROFILE AVATAR                       */}
      {/* ============================================================== */}
      <div className="flex items-center gap-2">
        {/* Ask Lio AI Button (Gradient Styling + ⌘K) */}
        <button
          type="button"
          onClick={onOpenAi}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-linear-to-r from-orange-500 via-rose-500 to-purple-600 hover:from-orange-600 hover:via-rose-600 hover:to-purple-700 text-white font-medium text-xs shadow-xs transition-all duration-150 cursor-pointer hover:shadow-sm"
          title="Ask Lio AI Assistant (⌘K or Alt+A)"
        >
          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
            <path d="M12 2L14.4 7.2L20 8.4L16 12.3L17 18L12 15.2L7 18L8 12.3L4 8.4L9.6 7.2L12 2Z" />
          </svg>
          <span className="font-semibold">Ask Lio</span>
          <kbd className="hidden sm:inline-block px-1 py-0.2 text-[10px] rounded bg-white/25 text-white font-mono">
            ⌘K
          </kbd>
        </button>

        {/* Theme Toggle Button (Light/Dark Sun/Moon) */}
        <button
          type="button"
          onClick={onToggleTheme}
          className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer border ${
            isDarkMode
              ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
          title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDarkMode ? (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          )}
        </button>

        {/* Search Icon */}
        <button
          type="button"
          onClick={onOpenSearch}
          className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer border ${
            isDarkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
          title="Search Orders or Menu (Ctrl+K)"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>

        {/* Notification Bell */}
        <button
          type="button"
          onClick={onOpenNotifications}
          className={`relative h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer border ${
            isDarkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
          title="Notifications"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span
            className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-orange-500 ring-2 ${
              isDarkMode ? 'ring-slate-900' : 'ring-white'
            }`}
          />
        </button>

        {/* User Profile Avatar with Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsProfileOpen((prev) => !prev)}
            className="flex items-center gap-1.5 focus:outline-none cursor-pointer group"
            title={`${userName} (Click to manage account)`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName}
                className="h-9 w-9 rounded-full object-cover border-2 border-orange-500 group-hover:ring-2 group-hover:ring-orange-300 transition-all shadow-2xs"
              />
            ) : (
              <div className="h-9 w-9 rounded-full bg-linear-to-tr from-orange-500 to-amber-500 text-white font-bold text-xs flex items-center justify-center shadow-2xs group-hover:ring-2 group-hover:ring-orange-300 transition-all">
                {initials}
              </div>
            )}
          </button>

          {/* Profile Dropdown Panel */}
          <ProfileDropdown
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
            user={user}
            onNavigate={onNavigateTab}
            onOpenShortcuts={onOpenShortcuts}
            onSwitchToPOS={onSwitchToPOS}
            onLogout={onLogout}
            isDarkMode={isDarkMode}
            onToggleTheme={onToggleTheme}
          />
        </div>
      </div>
    </header>
  );
}
