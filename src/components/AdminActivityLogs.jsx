import React, { useState, useEffect } from 'react';
import { fetchActivityLogs } from '../services/api';

const ACTION_COLORS = {
  USER_CREATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  USER_UPDATED: 'bg-blue-50 text-blue-700 border-blue-200',
  USER_STATUS_CHANGED: 'bg-amber-50 text-amber-700 border-amber-200',
  PASSWORD_RESET: 'bg-purple-50 text-purple-700 border-purple-200',
  PRICE_CHANGED: 'bg-orange-50 text-orange-700 border-orange-200',
  STOCK_ADJUSTED: 'bg-sky-50 text-sky-700 border-sky-200',
  SETTINGS_UPDATED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  LOGIN_SUCCESS: 'bg-slate-50 text-slate-700 border-slate-200',
  LOGIN_FAILED: 'bg-red-50 text-red-700 border-red-200',
  ORDER_CANCELLED: 'bg-red-50 text-red-700 border-red-200',
};

export default function AdminActivityLogs({ token }) {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAction, setSelectedAction] = useState('all');
  const [selectedResource, setSelectedResource] = useState('all');

  const loadLogs = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchActivityLogs(token, {
        search: searchQuery,
        action: selectedAction,
        resource: selectedResource,
        limit: 100,
      });
      setLogs(data || []);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load activity logs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [token, selectedAction, selectedResource]);

  return (
    <div className="flex flex-col gap-4 text-slate-800 antialiased">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Security &amp; Operational Activity Logs
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit trail recording user account changes, price modifications, stock movements, and administrative events.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-white border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors self-start sm:self-auto"
        >
          <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh Logs</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full md:w-auto">
          <input
            type="text"
            placeholder="Search by acting user, details, target item..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
            className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 cursor-pointer"
          >
            <option value="all">All Actions</option>
            <option value="PRICE_CHANGED">Price Changed</option>
            <option value="STOCK_ADJUSTED">Stock Adjusted</option>
            <option value="PRODUCT_CREATED">Product Added</option>
            <option value="USER_CREATED">User Created</option>
            <option value="USER_STATUS_CHANGED">Account Status</option>
            <option value="PASSWORD_RESET">Password Reset</option>
            <option value="SETTINGS_UPDATED">Settings Updated</option>
            <option value="ORDER_CANCELLED">Order Refund / Cancel</option>
            <option value="LOGIN_SUCCESS">Login Success</option>
            <option value="LOGIN_FAILED">Login Failed</option>
          </select>

          <select
            value={selectedResource}
            onChange={(e) => setSelectedResource(e.target.value)}
            className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 cursor-pointer"
          >
            <option value="all">All Resources</option>
            <option value="Product">Product</option>
            <option value="User">User</option>
            <option value="Order">Order</option>
            <option value="Setting">Setting</option>
            <option value="Auth">Auth</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
            <p className="mt-2 text-xs text-slate-500">Loading activity trail...</p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 text-center text-rose-600 font-medium text-xs">{errorMessage}</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No activity logs match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Acting User</th>
                  <th className="px-4 py-2.5">Resource</th>
                  <th className="px-4 py-2.5">Details</th>
                  <th className="px-4 py-2.5">Outcome</th>
                  <th className="px-4 py-2.5 text-right">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => {
                  const colorClass = ACTION_COLORS[l.action] || 'bg-slate-50 text-slate-700 border-slate-200';
                  const dateObj = new Date(l.createdAt);
                  const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  const formattedDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

                  return (
                    <tr key={l._id || l.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="font-semibold text-slate-900 block">{formattedDate}</span>
                        <span className="text-[10px] text-slate-500">{formattedTime}</span>
                      </td>

                      <td className="px-4 py-2.5">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border uppercase ${colorClass}`}>
                          {l.action.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900">{l.userName}</span>
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded uppercase font-medium border border-slate-200">
                            {l.userRole}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-2.5 text-slate-700 font-medium">{l.resource}</td>

                      <td className="px-4 py-2.5 text-slate-600 max-w-sm truncate" title={l.details}>
                        {l.details}
                      </td>

                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                            l.outcome === 'DENIED' || l.outcome === 'FAILURE'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {l.outcome || 'SUCCESS'}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 text-right text-slate-500 text-[11px] font-mono">
                        {l.ipAddress || '127.0.0.1'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
