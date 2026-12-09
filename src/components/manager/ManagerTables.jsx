import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchTables,
  createTable,
  updateTable,
  toggleTableStatus,
  deleteTable,
  unmergeTables,
} from '../../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
} from '../../services/realtime';
import { applyTableRealtimeEvent, applyOrderEventToTablesList } from '../../utils/realtimeSync';

const PRESET_SECTIONS = ['Main Area', 'Family Area', 'Outdoor / Patio', 'VIP Lounge'];

export default function ManagerTables({ token, onSwitchToPOS }) {
  const [tables, setTables] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all' | 'Available' | 'Occupied' | 'Reserved' | 'inactive'
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('All');

  // Add / Edit Table Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [tableName, setTableName] = useState('');
  const [tableCode, setTableCode] = useState('');
  const [tableSection, setTableSection] = useState('Main Area');
  const [customSection, setCustomSection] = useState('');
  const [tableCapacity, setTableCapacity] = useState('4');
  const [tableStatus, setTableStatus] = useState('Available');
  const [tableActive, setTableActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const showToast = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3500);
  };

  const loadTables = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchTables({}, token);
      setTables(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load restaurant tables.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    let syncTimer = null;
    const scheduleFullLoad = () => {
      if (syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = null;
        loadTables();
      }, 120);
    };

    const handleTableSocket = (payload) => {
      setTables((prev) => {
        const { nextTables, needsRefetch } = applyTableRealtimeEvent(prev, payload);
        if (needsRefetch) scheduleFullLoad();
        return nextTables;
      });
    };

    const handleOrderSocket = (payload) => {
      const ord = payload?.order || (payload?.orderId || payload?._id ? payload : null);
      if (!ord || payload?.action === 'merge') {
        scheduleFullLoad();
        return;
      }
      setTables((prev) => applyOrderEventToTablesList(prev, ord));
    };

    const unsubTables = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.TABLE_CREATED,
        SOCKET_EVENTS.TABLE_UPDATED,
        SOCKET_EVENTS.TABLE_STATUS_CHANGED,
      ],
      handleTableSocket
    );
    const unsubOrders = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.KOT_CREATED,
        SOCKET_EVENTS.ORDER_CREATED,
        SOCKET_EVENTS.ORDER_UPDATED,
        SOCKET_EVENTS.ORDER_COMPLETED,
        SOCKET_EVENTS.ORDER_CANCELLED,
      ],
      handleOrderSocket
    );
    const unsubReconnect = onRealtimeReconnect(() => loadTables());

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      unsubTables();
      unsubOrders();
      unsubReconnect();
    };
  }, [loadTables]);

  const openAddModal = () => {
    setEditingTable(null);
    setTableName('');
    setTableCode('');
    setTableSection(selectedSectionFilter !== 'All' ? selectedSectionFilter : 'Main Area');
    setCustomSection('');
    setTableCapacity('4');
    setTableStatus('Available');
    setTableActive(true);
    setErrorMsg('');
    setShowModal(true);
  };

  const openEditModal = (tbl) => {
    setEditingTable(tbl);
    setTableName(tbl.name || '');
    setTableCode(tbl.tableCode || '');
    const sec = tbl.section || 'Main Area';
    if (PRESET_SECTIONS.includes(sec)) {
      setTableSection(sec);
      setCustomSection('');
    } else {
      setTableSection('__custom__');
      setCustomSection(sec);
    }
    setTableCapacity(String(tbl.capacity || 4));
    setTableStatus(tbl.status === 'Reserved' ? 'Reserved' : 'Available');
    setTableActive(tbl.isActive !== false);
    setErrorMsg('');
    setShowModal(true);
  };

  const handleSaveTable = async (e) => {
    e.preventDefault();
    if (!tableName.trim()) {
      setErrorMsg('Table name or number is required.');
      return;
    }
    const resolvedSection =
      tableSection === '__custom__' ? customSection.trim() || 'Main Area' : tableSection;
    setIsSaving(true);
    setErrorMsg('');
    try {
      const payload = {
        name: tableName.trim(),
        tableCode: tableCode.trim(),
        section: resolvedSection,
        capacity: Math.max(1, Number(tableCapacity) || 4),
        isActive: Boolean(tableActive),
        ...(editingTable?.status === 'Occupied' ? {} : { status: tableStatus }),
      };

      if (editingTable) {
        await updateTable(editingTable._id || editingTable.id, payload, token);
        showToast(`Table "${payload.name}" updated.`);
      } else {
        await createTable(payload, token);
        showToast(`Table "${payload.name}" added to ${resolvedSection}.`);
      }
      setShowModal(false);
      await loadTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
      } catch {}
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save table.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (tbl) => {
    setErrorMsg('');
    try {
      const updated = await toggleTableStatus(tbl._id || tbl.id, token);
      showToast(`Table "${updated.name}" is now ${updated.isActive ? 'Active' : 'Inactive'}.`);
      await loadTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
      } catch {}
    } catch (err) {
      setErrorMsg(err.message || 'Could not toggle table active state.');
    }
  };

  const handleDeleteTable = async (tbl) => {
    if (!window.confirm(`Delete table "${tbl.name}"?`)) return;
    setErrorMsg('');
    try {
      await deleteTable(tbl._id || tbl.id, token);
      showToast(`Table "${tbl.name}" deleted.`);
      await loadTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
      } catch {}
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete table.');
    }
  };

  const handleUnmergeTable = async (tbl) => {
    setErrorMsg('');
    try {
      await unmergeTables(tbl._id || tbl.id, token);
      showToast(`Tables around "${tbl.name}" unmerged.`);
      await loadTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
      } catch {}
    } catch (err) {
      setErrorMsg(err.message || 'Could not unmerge tables.');
    }
  };

  const availableSections = useMemo(() => {
    const set = new Set(tables.map((t) => t.section || 'Main Area'));
    return ['All', ...Array.from(set)];
  }, [tables]);

  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      if (selectedSectionFilter !== 'All' && (t.section || 'Main Area') !== selectedSectionFilter) {
        return false;
      }
      if (selectedFilter === 'inactive') return t.isActive === false;
      if (selectedFilter === 'all') return true;
      return t.isActive !== false && t.status === selectedFilter;
    });
  }, [tables, selectedFilter, selectedSectionFilter]);

  const groupedBySection = useMemo(() => {
    const groups = new Map();
    for (const tbl of filteredTables) {
      const sec = tbl.section || 'Main Area';
      if (!groups.has(sec)) groups.set(sec, []);
      groups.get(sec).push(tbl);
    }
    return Array.from(groups.entries());
  }, [filteredTables]);

  const stats = useMemo(() => {
    const active = tables.filter((t) => t.isActive !== false);
    const occupied = active.filter((t) => t.status === 'Occupied');
    const available = active.filter((t) => t.status === 'Available');
    const reserved = active.filter((t) => t.status === 'Reserved');
    const inactive = tables.filter((t) => t.isActive === false);
    const runningSales = occupied.reduce((sum, t) => sum + (Number(t.activeOrder?.total) || 0), 0);
    return {
      total: tables.length,
      occupied: occupied.length,
      available: available.length,
      reserved: reserved.length,
      inactive: inactive.length,
      runningSales,
    };
  }, [tables]);

  return (
    <div className="space-y-4 text-slate-800">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Table Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create restaurant tables, set seating capacity, toggle active availability, and track live table orders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTables}
            disabled={isLoading}
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="cursor-pointer rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 transition-colors"
          >
            + Add Table
          </button>
          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Open POS
            </button>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer text-rose-600 font-bold">✕</button>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-md p-3 border border-slate-200">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Total Tables</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white rounded-md p-3 border border-slate-200">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Available</span>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">{stats.available}</div>
        </div>
        <div className="bg-white rounded-md p-3 border border-slate-200">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Occupied</span>
          <div className="text-xl font-bold font-mono text-amber-600 mt-1">{stats.occupied}</div>
        </div>
        <div className="bg-white rounded-md p-3 border border-slate-200">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Active Table Bills</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">₹{stats.runningSales.toFixed(0)}</div>
        </div>
      </div>

      {/* Filter Tabs & Section Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'Available', label: `Available (${stats.available})` },
            { id: 'Occupied', label: `Occupied (${stats.occupied})` },
            { id: 'Reserved', label: `Reserved (${stats.reserved})` },
            { id: 'inactive', label: `Inactive (${stats.inactive})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedFilter(tab.id)}
              className={`cursor-pointer px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                selectedFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {availableSections.length > 2 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {availableSections.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSelectedSectionFilter(sec)}
                className={`cursor-pointer px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  selectedSectionFilter === sec
                    ? 'bg-orange-500 text-white'
                    : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-50'
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tables Grid Grouped by Floor / Section */}
      {isLoading ? (
        <div className="flex h-40 items-center justify-center rounded-md border border-slate-200 bg-white text-xs text-slate-500">
          Loading restaurant tables...
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="rounded-md border border-slate-200 bg-white py-10 text-center space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            {tables.length === 0 ? 'No restaurant tables created yet' : 'No tables match this filter'}
          </p>
          <p className="text-[11px] text-slate-500">
            Add tables such as T1, T2 in Main Area or F1, F2 in Family Area for dine-in ordering.
          </p>
          {tables.length === 0 && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-2 cursor-pointer rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
            >
              + Add First Table
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {groupedBySection.map(([sectionName, sectionTables]) => (
            <div key={sectionName} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {sectionName} ({sectionTables.length})
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {sectionTables.map((tbl) => {
                  const isOccupied = tbl.status === 'Occupied';
                  const isReserved = tbl.status === 'Reserved';
                  const isInactive = tbl.isActive === false;
                  const isMerged = Boolean(tbl.isMergedPrimary || tbl.mergedWithTableId);
                  const badgeClass = isInactive
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : isOccupied
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : isReserved
                        ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-200';

                  return (
                    <div
                      key={tbl._id || tbl.id}
                      className={`rounded-md p-3.5 border flex flex-col justify-between bg-white ${
                        isInactive
                          ? 'border-slate-200 opacity-70'
                          : isOccupied
                            ? 'border-amber-300 bg-amber-50/20'
                            : 'border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-slate-900 truncate block">{tbl.name}</span>
                            {tbl.tableCode && tbl.tableCode !== tbl.name && (
                              <span className="text-[10px] font-mono text-slate-500">Code: {tbl.tableCode}</span>
                            )}
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase border shrink-0 ${badgeClass}`}>
                            {isInactive ? 'Inactive' : tbl.status}
                          </span>
                        </div>

                        {tbl.isMergedPrimary && Array.isArray(tbl.mergedTableNames) && tbl.mergedTableNames.length > 1 && (
                          <div className="mt-1.5 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                            Combined Seating: {tbl.mergedTableNames.join(' + ')} ({tbl.combinedCapacity || tbl.capacity} seats)
                          </div>
                        )}
                        {tbl.mergedWithTableId && tbl.mergedWithTableName && (
                          <div className="mt-1.5 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                            Merged with {tbl.mergedWithTableName}
                          </div>
                        )}

                        <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Capacity:</span>
                            <span className="font-semibold text-slate-800">{tbl.capacity} Seats</span>
                          </div>

                          {isOccupied && tbl.activeOrder ? (
                            <>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">Active Order:</span>
                                <span className="font-mono font-semibold text-orange-600">
                                  {tbl.activeOrder.orderNumber}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                                <span className="font-medium text-slate-700">Order Total:</span>
                                <span className="font-bold font-mono text-slate-900">
                                  ₹{Number(tbl.activeOrder.total || 0).toFixed(2)}
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="py-1.5 text-[11px] text-slate-400">
                              {isInactive ? 'Hidden from cashier selection' : isReserved ? 'Marked as Reserved' : 'Ready for ordering'}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(tbl)}
                          className="flex-1 cursor-pointer rounded border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        {isMerged && (
                          <button
                            type="button"
                            onClick={() => handleUnmergeTable(tbl)}
                            className="cursor-pointer rounded border border-blue-200 bg-blue-50 px-2 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                          >
                            Unmerge
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isOccupied || isMerged}
                          onClick={() => handleToggleActive(tbl)}
                          className="flex-1 cursor-pointer rounded border border-slate-300 bg-white py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {isInactive ? 'Activate' : 'Deactivate'}
                        </button>
                        <button
                          type="button"
                          disabled={isOccupied || isMerged}
                          onClick={() => handleDeleteTable(tbl)}
                          className="cursor-pointer rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed"
                          title={isOccupied || isMerged ? 'Cannot delete active or merged table' : 'Delete table'}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Table Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {editingTable ? `Edit Table: ${editingTable.name}` : 'Add New Table'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="cursor-pointer text-slate-400 hover:text-slate-700 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTable} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Table Name / Number *</label>
                  <input
                    type="text"
                    required
                    value={tableName}
                    onChange={(e) => setTableName(e.target.value)}
                    placeholder="e.g., T1, F1, Family Table"
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Table Number / Code</label>
                  <input
                    type="text"
                    value={tableCode}
                    onChange={(e) => setTableCode(e.target.value)}
                    placeholder="e.g., 01, T1, F1"
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Floor / Section *</label>
                  <select
                    value={tableSection}
                    onChange={(e) => setTableSection(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                  >
                    {PRESET_SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                    <option value="__custom__">+ Custom Area...</option>
                  </select>
                </div>

                {tableSection === '__custom__' ? (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Custom Area Name *</label>
                    <input
                      type="text"
                      required
                      value={customSection}
                      onChange={(e) => setCustomSection(e.target.value)}
                      placeholder="e.g., Rooftop, Garden"
                      className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Capacity (Seats) *</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      required
                      value={tableCapacity}
                      onChange={(e) => setTableCapacity(e.target.value)}
                      className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                )}
              </div>

              {tableSection === '__custom__' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Capacity (Seats) *</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={tableCapacity}
                    onChange={(e) => setTableCapacity(e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Table Status</label>
                <select
                  value={tableStatus}
                  disabled={editingTable?.status === 'Occupied'}
                  onChange={(e) => setTableStatus(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100"
                >
                  <option value="Available">Available</option>
                  <option value="Reserved">Reserved</option>
                </select>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={tableActive}
                  disabled={editingTable?.status === 'Occupied'}
                  onChange={(e) => setTableActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                <span className="font-medium text-slate-700">Active (visible in cashier table selection)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="cursor-pointer rounded-md bg-orange-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingTable ? 'Save Changes' : 'Create Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
