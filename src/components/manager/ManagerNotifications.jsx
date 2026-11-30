import React, { useState, useEffect } from 'react';
import { fetchNotifications } from '../../services/api';

export default function ManagerNotifications({ token }) {
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAlerts = async () => {
    setIsLoading(true);
    try {
      const data = await fetchNotifications(token);
      setNotifications(data);
    } catch (err) {
      console.warn('Failed to load notifications:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [token]);

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Store Notifications &amp; Operational Alerts
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time triggers for inventory depletion, high refunds, large discounts, and attendance.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAlerts}
          className="cursor-pointer h-8 px-3 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors"
        >
          Refresh Alerts
        </button>
      </div>

      <div className="space-y-2.5">
        {isLoading ? (
          <div className="py-16 text-center text-slate-500 text-xs">Loading alerts...</div>
        ) : notifications.length === 0 ? (
          <div className="bg-white rounded-lg p-10 text-center border border-slate-200 shadow-2xs text-slate-500">
            <p className="text-sm font-semibold text-slate-800">All Systems Normal</p>
            <p className="text-xs mt-1">No stock depletions or unauthorized discounts detected.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`bg-white rounded-lg p-3.5 border shadow-2xs flex items-center justify-between gap-3 transition-colors ${
                n.type === 'danger'
                  ? 'border-red-200 bg-red-50/20'
                  : n.type === 'warning'
                  ? 'border-amber-200 bg-amber-50/20'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                  n.type === 'danger'
                    ? 'bg-red-100 text-red-800 border border-red-200'
                    : n.type === 'warning'
                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}>
                  {n.type === 'danger' ? 'Critical' : n.type === 'warning' ? 'Warning' : 'Info'}
                </span>
                <div>
                  <h4 className="font-semibold text-xs text-slate-900">{n.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-slate-500 shrink-0 font-mono">{n.time}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
