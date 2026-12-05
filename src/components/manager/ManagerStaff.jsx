import React, { useState, useEffect } from 'react';
import {
  fetchStaffList,
  createStaff,
  updateStaff,
  deleteStaff,
  fetchAttendance,
  clockInStaff,
  clockOutStaff,
} from '../../services/api';
import { getKolkataTodayString } from '../../utils/dateUtils';

export default function ManagerStaff({ token, subTab = 'list' }) {
  const [activeSubTab, setActiveSubTab] = useState(subTab);
  const [staffList, setStaffList] = useState([]);
  const [attendanceList, setAttendanceList] = useState([]);
  const [attendanceDateFilter, setAttendanceDateFilter] = useState('all'); // 'all' | YYYY-MM-DD
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showClockInModal, setShowClockInModal] = useState(false);
  const [selectedStaffIdToClockIn, setSelectedStaffIdToClockIn] = useState('');
  const [clockInNotes, setClockInNotes] = useState('');

  // Form states
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Cashier');
  const [newPhone, setNewPhone] = useState('');
  const [newSalary, setNewSalary] = useState(20000);
  const [newShift, setNewShift] = useState('Morning (8am-4pm)');
  const [newEmail, setNewEmail] = useState('');

  const availableStaffToClockIn = staffList.filter(
    (s) => s.status === 'active' && !attendanceList.some((a) => a.staffId === s.staffId && !a.clockOut)
  );

  const loadAll = async (dateFilter = attendanceDateFilter) => {
    setIsLoading(true);
    try {
      const [staffData, attData] = await Promise.all([
        fetchStaffList(token),
        fetchAttendance(dateFilter || 'all', token),
      ]);
      setStaffList(staffData);
      setAttendanceList(attData);
    } catch (err) {
      console.warn('Failed to load staff/attendance:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll(attendanceDateFilter);
  }, [token, attendanceDateFilter]);

  useEffect(() => {
    const handleAttSync = () => loadAll(attendanceDateFilter);
    window.addEventListener('laban_attendance_updated', handleAttSync);
    window.addEventListener('focus', handleAttSync);
    return () => {
      window.removeEventListener('laban_attendance_updated', handleAttSync);
      window.removeEventListener('focus', handleAttSync);
    };
  }, [attendanceDateFilter, token]);

  useEffect(() => {
    if (subTab) setActiveSubTab(subTab);
  }, [subTab]);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await createStaff(
        {
          name: newName.trim(),
          role: newRole,
          phone: newPhone.trim(),
          email: newEmail.trim(),
          salary: Number(newSalary),
          assignedShift: newShift,
        },
        token
      );
      setShowAddModal(false);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to add staff');
    }
  };

  const handleClockIn = async (staff) => {
    try {
      await clockInStaff(
        {
          staffId: staff.staffId,
          staffName: staff.name,
          notes: 'Clocked in from Manager panel',
        },
        token
      );
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to clock in');
    }
  };

  const handleClockOut = async (attId) => {
    try {
      await clockOutStaff({ id: attId, notes: 'Clocked out from Manager panel' }, token);
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to clock out');
    }
  };

  const handleOpenClockInModal = () => {
    const first = availableStaffToClockIn[0];
    if (first) {
      setSelectedStaffIdToClockIn(first.staffId);
    }
    setClockInNotes('');
    setShowClockInModal(true);
  };

  const handleModalClockInSubmit = async (e) => {
    e.preventDefault();
    const staff = staffList.find((s) => s.staffId === selectedStaffIdToClockIn);
    if (!staff) return;
    try {
      await clockInStaff(
        {
          staffId: staff.staffId,
          staffName: staff.name,
          notes: clockInNotes.trim() || `Clocked in as ${staff.role}`,
        },
        token
      );
      setShowClockInModal(false);
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to clock in');
    }
  };

  return (
    <div className="flex flex-col gap-4 text-slate-800 antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Staff &amp; Workforce Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage store team members, shift schedules, daily attendance, and cashier performance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors"
        >
          <span>+ Add Staff Member</span>
        </button>
      </div>

      {/* Subtab Navigation */}
      <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md w-fit">
        {[
          { id: 'list', label: 'Staff Roster' },
          { id: 'attendance', label: 'Daily Attendance' },
          { id: 'shifts', label: 'Assigned Shifts' },
          { id: 'performance', label: 'Staff Performance' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id)}
            className={`cursor-pointer px-3.5 py-1.5 rounded text-xs font-medium transition-all ${
              activeSubTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Content depending on Active Subtab */}
      {activeSubTab === 'list' && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-white">
            <h3 className="text-xs font-semibold text-slate-900">Store Staff Directory ({staffList.length} members)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="px-3 py-2.5">Staff ID</th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Shift</th>
                  <th className="px-3 py-2.5">Salary</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Quick Clock-In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((staff) => {
                  const hasClockedInToday = attendanceList.some(
                    (a) => a.staffId === staff.staffId && !a.clockOut
                  );

                  return (
                    <tr key={staff._id || staff.staffId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3 py-2.5 font-mono text-slate-600">{staff.staffId}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{staff.name}</td>
                      <td className="px-3 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px] border border-slate-200">
                          {staff.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">{staff.phone || staff.email || '—'}</td>
                      <td className="px-3 py-2.5 text-slate-600">{staff.assignedShift}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">₹{staff.salary.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                            staff.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {staff.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {hasClockedInToday ? (
                          <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            On Shift
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleClockIn(staff)}
                            className="cursor-pointer px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors"
                          >
                            Clock In
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'attendance' && (() => {
        const filteredAttendance = attendanceList.filter((att) => {
          const q = attendanceSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            String(att.staffName || '').toLowerCase().includes(q) ||
            String(att.staffId || '').toLowerCase().includes(q) ||
            String(att.role || '').toLowerCase().includes(q)
          );
        });

        const formatDuration = (att) => {
          if (!att.clockOut) {
            const mins = Math.max(0, Math.round((Date.now() - new Date(att.clockIn).getTime()) / 60000));
            const h = Math.floor(mins / 60);
            const m = mins % 60;
            return `${h}h ${m}m (Live)`;
          }
          if (typeof att.workingMinutes === 'number' && att.workingMinutes >= 0) {
            const h = Math.floor(att.workingMinutes / 60);
            const m = att.workingMinutes % 60;
            return `${h}h ${m}m`;
          }
          return `${Number(att.workingHours || 0).toFixed(2)} hrs`;
        };

        return (
        <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 border-b border-slate-200 bg-white">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Attendance Management</h3>
              <p className="text-[11px] text-slate-500">
                Automatic cashier POS login/logout tracking and manual staff shift logs
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search employee name or ID..."
                value={attendanceSearch}
                onChange={(e) => setAttendanceSearch(e.target.value)}
                className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-800 focus:outline-none focus:border-orange-500"
              />
              <button
                type="button"
                onClick={() => setAttendanceDateFilter('all')}
                className={`cursor-pointer h-8 px-2.5 rounded-md text-xs font-medium ${
                  attendanceDateFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                All Dates
              </button>
              <button
                type="button"
                onClick={() => setAttendanceDateFilter(getKolkataTodayString())}
                className={`cursor-pointer h-8 px-2.5 rounded-md text-xs font-medium ${
                  attendanceDateFilter === getKolkataTodayString()
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Today
              </button>
              <input
                type="date"
                value={attendanceDateFilter === 'all' ? '' : attendanceDateFilter}
                onChange={(e) => setAttendanceDateFilter(e.target.value || 'all')}
                className="h-8 rounded-md border border-slate-300 px-2 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={() => loadAll(attendanceDateFilter)}
                className="cursor-pointer h-8 px-2.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={handleOpenClockInModal}
                className="cursor-pointer h-8 px-3 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs transition-colors"
              >
                + Clock In Staff
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="px-3 py-2.5">Employee Name</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Check-In Time</th>
                  <th className="px-3 py-2.5">Check-Out Time</th>
                  <th className="px-3 py-2.5">Total Working Hours</th>
                  <th className="px-3 py-2.5">Attendance Status</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <p className="font-semibold text-slate-800 text-xs">No attendance records found</p>
                        <p className="text-[11px] text-slate-500">Cashiers are checked in automatically when they log into POS</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredAttendance.map((att) => {
                    const isCheckedIn = !att.clockOut;
                    const badgeLabel = isCheckedIn ? 'Checked In' : (att.shiftStatus || 'Checked Out');
                    return (
                    <tr key={att._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-slate-900 block">{att.staffName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {att.staffId} {att.role ? `• ${att.role.toUpperCase()}` : ''}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{att.date}</td>
                      <td className="px-3 py-2.5 text-emerald-700 font-medium">
                        {att.clockIn ? new Date(att.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 font-medium">
                        {att.clockOut ? new Date(att.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Still on shift'}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{formatDuration(att)}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                          isCheckedIn
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}>
                          {badgeLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {isCheckedIn && (
                          <button
                            type="button"
                            onClick={() => handleClockOut(att._id)}
                            className="cursor-pointer px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors"
                          >
                            Clock Out
                          </button>
                        )}
                      </td>
                    </tr>
                  );})
                )}
              </tbody>
            </table>
          </div>
        </div>
        );
      })()}

      {(activeSubTab === 'shifts' || activeSubTab === 'performance') && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {staffList.map((staff) => (
            <div key={staff._id || staff.staffId} className="bg-white rounded-lg p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 text-xs">{staff.name}</span>
                  <span className="text-[11px] bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded border border-slate-200">
                    {staff.role}
                  </span>
                </div>
                <div className="mt-2.5 space-y-1 text-xs text-slate-500">
                  <p><span className="text-slate-700 font-medium">Shift:</span> {staff.assignedShift}</p>
                  <p><span className="text-slate-700 font-medium">Branch:</span> {staff.branch}</p>
                  <p><span className="text-slate-700 font-medium">Status:</span> {staff.status}</p>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 text-[11px]">Monthly Compensation</span>
                <span className="font-semibold text-slate-900">₹{staff.salary.toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Add Staff Member</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleAddStaff} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Job Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="Head Cashier">Head Cashier</option>
                    <option value="Cashier">Cashier</option>
                    <option value="Chef">Chef</option>
                    <option value="Barista">Barista</option>
                    <option value="Supervisor">Supervisor</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Monthly Salary (₹)</label>
                  <input
                    type="number"
                    value={newSalary}
                    onChange={(e) => setNewSalary(e.target.value)}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">Phone Number</label>
                <input
                  type="text"
                  placeholder="+91 98765 00000"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">Shift</label>
                <select
                  value={newShift}
                  onChange={(e) => setNewShift(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                >
                  <option value="Morning (8am-4pm)">Morning (8am-4pm)</option>
                  <option value="Evening (4pm-12am)">Evening (4pm-12am)</option>
                  <option value="Full Day">Full Day</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
                >
                  Save Staff Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clock In Modal (from Attendance View) */}
      {showClockInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Clock In Staff Member</h3>
              <button
                type="button"
                onClick={() => setShowClockInModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {availableStaffToClockIn.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 space-y-3">
                <p className="font-medium text-slate-700">All registered staff members are already clocked in today.</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowClockInModal(false);
                    setShowAddModal(true);
                  }}
                  className="px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-md text-xs cursor-pointer shadow-xs transition-colors"
                >
                  + Add New Staff Member
                </button>
              </div>
            ) : (
              <form onSubmit={handleModalClockInSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Select Staff Member:</label>
                  <select
                    value={selectedStaffIdToClockIn}
                    onChange={(e) => setSelectedStaffIdToClockIn(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    required
                  >
                    {availableStaffToClockIn.map((st) => (
                      <option key={st._id || st.staffId} value={st.staffId}>
                        {st.name} — [{st.role || 'Cashier'}] ({st.staffId})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-medium text-slate-700 block mb-1">Shift / Note (Optional):</label>
                  <input
                    type="text"
                    placeholder="e.g. Counter Shift, Morning Register"
                    value={clockInNotes}
                    onChange={(e) => setClockInNotes(e.target.value)}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowClockInModal(false)}
                    className="px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
                  >
                    Confirm Clock In
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
