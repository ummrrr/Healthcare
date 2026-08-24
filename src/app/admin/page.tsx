'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  Shield,
  UserPlus,
  Calendar,
  AlertTriangle,
  BellRing,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Stethoscope,
  Send,
  PlayCircle,
  ToggleLeft,
  ToggleRight,
  Edit2,
  Trash2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { format } from 'date-fns';

export default function AdminPortal() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'doctors' | 'leave' | 'logs'>('doctors');

  // Doctor Management State
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [showAddDoctorModal, setShowAddDoctorModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<any | null>(null);

  // New Doctor Form State
  const [docName, setDocName] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPassword, setDocPassword] = useState('doctor123');
  const [docSpecialisation, setDocSpecialisation] = useState('Cardiology');
  const [docSlotDuration, setDocSlotDuration] = useState('30');
  const [docRoom, setDocRoom] = useState('Suite 101');
  const [docBio, setDocBio] = useState('');
  const [savingDoctor, setSavingDoctor] = useState(false);

  // Leave Management State
  const [leaveDays, setLeaveDays] = useState<any[]>([]);
  const [leaveDoctorId, setLeaveDoctorId] = useState('');
  const [leaveDate, setLeaveDate] = useState(
    new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
  );
  const [leaveReason, setLeaveReason] = useState('Medical Conference & Training');
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveResultAlert, setLeaveResultAlert] = useState<any | null>(null);

  // Notification Logs State
  const [logs, setLogs] = useState<any[]>([]);
  const [logStats, setLogStats] = useState<any>({ total: 0, sent: 0, failed: 0, pending: 0 });
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [triggeringJob, setTriggeringJob] = useState(false);
  const [jobResult, setJobResult] = useState<string | null>(null);

  const fetchDoctors = () => {
    setLoadingDoctors(true);
    fetch('/api/doctors?all=true')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setDoctors(data.doctors);
          if (data.doctors.length > 0 && !leaveDoctorId) {
            setLeaveDoctorId(data.doctors[0].id);
          }
        }
      })
      .finally(() => setLoadingDoctors(false));
  };

  const fetchLeaveDays = () => {
    fetch('/api/admin/leave')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setLeaveDays(data.leaveDays);
      });
  };

  const fetchLogs = () => {
    setLoadingLogs(true);
    fetch('/api/admin/logs')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setLogs(data.logs);
          setLogStats(data.stats);
        }
      })
      .finally(() => setLoadingLogs(false));
  };

  useEffect(() => {
    fetchDoctors();
    fetchLeaveDays();
    fetchLogs();
  }, [user]);

  // Create or Update Doctor Profile (FR-1, FR-2)
  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDoctor(true);

    try {
      if (editingDoctor) {
        // Update existing doctor
        const res = await fetch(`/api/doctors/${editingDoctor.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: docName,
            specialisation: docSpecialisation,
            slot_duration_mins: Number(docSlotDuration),
            room_number: docRoom,
            bio: docBio,
          }),
        });
        if (!res.ok) throw new Error('Failed to update doctor');
      } else {
        // Create new doctor
        const res = await fetch('/api/doctors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: docName,
            email: docEmail,
            password: docPassword,
            specialisation: docSpecialisation,
            slot_duration_mins: Number(docSlotDuration),
            room_number: docRoom,
            bio: docBio,
          }),
        });
        if (!res.ok) throw new Error('Failed to create doctor');
      }

      setShowAddDoctorModal(false);
      setEditingDoctor(null);
      fetchDoctors();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingDoctor(false);
    }
  };

  // Toggle Doctor Active Status (FR-1)
  const handleToggleActive = async (doctor: any) => {
    try {
      await fetch(`/api/doctors/${doctor.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !doctor.is_active }),
      });
      fetchDoctors();
    } catch (e) {
      console.error(e);
    }
  };

  // Mark Doctor Leave with Conflict Cascade (FR-3, FR-4)
  const handleScheduleLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveDoctorId || !leaveDate) return;

    setSubmittingLeave(true);
    setLeaveResultAlert(null);

    try {
      const res = await fetch('/api/admin/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorId: leaveDoctorId,
          date: leaveDate,
          reason: leaveReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to record leave');
        return;
      }

      setLeaveResultAlert(data);
      fetchLeaveDays();
      fetchLogs();
    } catch (err: any) {
      alert(err.message || 'Leave schedule error');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleDeleteLeave = async (id: string) => {
    if (!confirm('Remove this leave record?')) return;
    try {
      await fetch(`/api/admin/leave?id=${id}`, { method: 'DELETE' });
      fetchLeaveDays();
    } catch (e) {
      console.error(e);
    }
  };

  // Manually Trigger Background Jobs
  const handleTriggerJob = async (jobType: string) => {
    setTriggeringJob(true);
    setJobResult(null);
    try {
      const res = await fetch('/api/admin/cron-trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: jobType }),
      });
      const data = await res.json();
      setJobResult(`Cron Trigger Success: ${JSON.stringify(data.results)}`);
      fetchLogs();
    } catch (e: any) {
      setJobResult(`Trigger Error: ${e.message}`);
    } finally {
      setTriggeringJob(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Admin Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Clinic Administration Console</h1>
            <p className="text-xs text-slate-500">
              Doctor Profiles, Working Hours & Leave Reschedule Cascades, Notification Reliability Logs
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setActiveTab('doctors')}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'doctors' ? 'bg-white text-blue-700 shadow-xs font-bold' : 'text-slate-600'
            }`}
          >
            Doctors ({doctors.length})
          </button>
          <button
            onClick={() => setActiveTab('leave')}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'leave' ? 'bg-white text-blue-700 shadow-xs font-bold' : 'text-slate-600'
            }`}
          >
            Leave & Reschedule Cascade ({leaveDays.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('logs');
              fetchLogs();
            }}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'logs' ? 'bg-white text-blue-700 shadow-xs font-bold' : 'text-slate-600'
            }`}
          >
            Notification Logs & Workers
          </button>
        </div>
      </div>

      {/* ======================= TAB 1: DOCTORS MANAGEMENT (FR-1, FR-2) ======================= */}
      {activeTab === 'doctors' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Registered Medical Doctors</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure specialisations, custom slot durations (15m, 20m, 30m, 45m, 60m), and active status.
              </p>
            </div>
            <button
              onClick={() => {
                setEditingDoctor(null);
                setDocName('');
                setDocEmail('');
                setDocPassword('doctor123');
                setDocSpecialisation('Cardiology');
                setDocSlotDuration('30');
                setDocRoom('Suite 101');
                setDocBio('');
                setShowAddDoctorModal(true);
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition"
            >
              <UserPlus className="w-4 h-4" /> Add New Doctor
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className={`bg-white rounded-2xl border p-6 space-y-4 shadow-sm transition ${
                  doc.is_active ? 'border-slate-200' : 'border-slate-200 bg-slate-50 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{doc.user.name}</h3>
                    <p className="text-xs text-blue-700 font-semibold">{doc.specialisation}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{doc.user.email}</p>
                  </div>

                  <button
                    onClick={() => handleToggleActive(doc)}
                    title={doc.is_active ? 'Deactivate Doctor' : 'Activate Doctor'}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    {doc.is_active ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        Active
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-bold">
                        Inactive
                      </span>
                    )}
                  </button>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {doc.bio || 'General clinical consultation provider.'}
                </p>

                <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1.5 text-slate-700 border border-slate-100">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Slot Duration:</span>
                    <span className="font-bold text-slate-800">{doc.slot_duration_mins} Minutes</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Room / Suite:</span>
                    <span className="text-slate-800">{doc.room_number || 'Main Suite'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Schedule:</span>
                    <span className="text-slate-800">Mon-Fri (09:00 - 17:00)</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setEditingDoctor(doc);
                      setDocName(doc.user.name);
                      setDocEmail(doc.user.email);
                      setDocSpecialisation(doc.specialisation);
                      setDocSlotDuration(doc.slot_duration_mins.toString());
                      setDocRoom(doc.room_number || '');
                      setDocBio(doc.bio || '');
                      setShowAddDoctorModal(true);
                    }}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit Profile
                  </button>

                  <button
                    onClick={() => handleToggleActive(doc)}
                    className={`text-xs font-semibold ${
                      doc.is_active ? 'text-red-600 hover:text-red-800' : 'text-emerald-600 hover:text-emerald-800'
                    }`}
                  >
                    {doc.is_active ? 'Deactivate' : 'Reactivate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================= TAB 2: LEAVE & CONFLICT CASCADE (FR-3, FR-4) ======================= */}
      {activeTab === 'leave' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Schedule Doctor Leave Form */}
          <div className="lg:col-span-5 space-y-6">
            <form onSubmit={handleScheduleLeave} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" /> Schedule Doctor Leave
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Marking a leave day automatically queries existing bookings, updates patient appointment statuses to <strong>NEEDS_RESCHEDULE</strong>, and triggers instant email alerts.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Doctor *</label>
                <select
                  required
                  value={leaveDoctorId}
                  onChange={(e) => setLeaveDoctorId(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.user.name} ({d.specialisation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Leave Date *</label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Leave</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Annual Medical Conference"
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              <button
                type="submit"
                disabled={submittingLeave}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submittingLeave ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Checking Conflicts & Cascading...
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4" /> Record Leave & Cascade Reschedule
                  </>
                )}
              </button>
            </form>

            {/* Cascade Result Alert */}
            {leaveResultAlert && (
              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-amber-900">
                  <CheckCircle2 className="w-5 h-5 text-amber-600" />
                  <span>Leave Recorded & Cascade Dispatched!</span>
                </div>
                <p>
                  Doctor marked on leave for <strong>{leaveResultAlert.leaveDay.date}</strong>.
                </p>
                <div className="p-3 bg-white rounded-xl border border-amber-200 space-y-1">
                  <span className="font-bold text-amber-900 block">
                    Affected Bookings: {leaveResultAlert.affectedAppointmentsCount}
                  </span>
                  {leaveResultAlert.affectedAppointmentsCount > 0 ? (
                    <p className="text-[11px] text-amber-800">
                      All {leaveResultAlert.affectedAppointmentsCount} patient(s) were notified via email and their appointment statuses were transitioned to <strong>NEEDS_RESCHEDULE</strong>.
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500">No overlapping appointments existed on this date.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Scheduled Leave Days List */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-900 text-sm">Scheduled Doctor Leave Records</h3>

              {leaveDays.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">No upcoming doctor leave scheduled.</div>
              ) : (
                <div className="space-y-3">
                  {leaveDays.map((leave) => (
                    <div
                      key={leave.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-900">Dr. {leave.doctor.user.name}</span>
                        <p className="text-slate-600 font-medium">Date: <strong>{leave.date}</strong></p>
                        <p className="text-[11px] text-slate-500">Reason: {leave.reason || 'Not specified'}</p>
                      </div>

                      <button
                        onClick={() => handleDeleteLeave(leave.id)}
                        className="text-slate-400 hover:text-red-600 p-2"
                        title="Remove Leave"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================= TAB 3: LOGS & BACKGROUND WORKERS (FR-25, NFR-5) ======================= */}
      {activeTab === 'logs' && (
        <div className="space-y-6">
          {/* Top Status & Job Triggers */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold">Total Notifications</span>
              <p className="text-2xl font-black text-slate-900 mt-1">{logStats.total}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-xs text-emerald-600 font-semibold">Successfully Sent</span>
              <p className="text-2xl font-black text-emerald-700 mt-1">{logStats.sent}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-xs text-red-600 font-semibold">Failed / In-Retry Queue</span>
              <p className="text-2xl font-black text-red-700 mt-1">{logStats.failed}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-xs text-amber-600 font-semibold">Pending Queue</span>
              <p className="text-2xl font-black text-amber-700 mt-1">{logStats.pending}</p>
            </div>
          </div>

          {/* Manual Background Worker Triggers */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Background Workers & Cron Dispatcher</h3>
                <p className="text-xs text-slate-500">
                  Execute automated cron routines on-demand for verification and retry processing.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                disabled={triggeringJob}
                onClick={() => handleTriggerJob('ALL')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition disabled:opacity-50 shadow-sm"
              >
                <PlayCircle className="w-4 h-4 text-white" /> Run All Workers
              </button>

              <button
                disabled={triggeringJob}
                onClick={() => handleTriggerJob('MEDICATIONS')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <Clock className="w-4 h-4" /> Dispatch Medication Reminders
              </button>

              <button
                disabled={triggeringJob}
                onClick={() => handleTriggerJob('RETRIES')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <RefreshCw className="w-4 h-4" /> Process Retry Backoff Queue
              </button>
            </div>

            {jobResult && (
              <div className="p-3 bg-slate-100 rounded-xl text-xs font-mono text-slate-800 mt-2">
                {jobResult}
              </div>
            )}
          </div>

          {/* Logs Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Real-time Notification Log & Audit Trail</h3>
              <button
                onClick={fetchLogs}
                className="p-1.5 text-xs text-slate-500 hover:text-slate-800 rounded-lg flex items-center gap-1 border border-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="p-3">Type</th>
                    <th className="p-3">Recipient</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Retry Count</th>
                    <th className="p-3">Channel</th>
                    <th className="p-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="p-3 font-semibold text-slate-900">{log.type}</td>
                      <td className="p-3 font-mono text-[11px]">{log.recipient_email}</td>
                      <td className="p-3">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            log.status === 'SENT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'FAILED'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="p-3">{log.retry_count} / 3</td>
                      <td className="p-3">{log.channel}</td>
                      <td className="p-3 text-slate-400">{format(new Date(log.created_at), 'MMM do, hh:mm a')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT DOCTOR MODAL */}
      {showAddDoctorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-5 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingDoctor ? 'Edit Doctor Profile' : 'Onboard New Physician'}
              </h3>
              <button
                onClick={() => setShowAddDoctorModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDoctor} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor Name *</label>
                <input
                  type="text"
                  required
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="e.g. Dr. Jane Smith"
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              {!editingDoctor && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={docEmail}
                      onChange={(e) => setDocEmail(e.target.value)}
                      placeholder="dr.smith@clinic.com"
                      className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Default Password *</label>
                    <input
                      type="password"
                      required
                      value={docPassword}
                      onChange={(e) => setDocPassword(e.target.value)}
                      className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Specialisation *</label>
                  <input
                    type="text"
                    required
                    value={docSpecialisation}
                    onChange={(e) => setDocSpecialisation(e.target.value)}
                    placeholder="e.g. Cardiology"
                    className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Slot Duration *</label>
                  <select
                    value={docSlotDuration}
                    onChange={(e) => setDocSlotDuration(e.target.value)}
                    className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                  >
                    <option value="15">15 Minutes</option>
                    <option value="20">20 Minutes</option>
                    <option value="30">30 Minutes</option>
                    <option value="45">45 Minutes</option>
                    <option value="60">60 Minutes</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Room / Suite Number</label>
                <input
                  type="text"
                  value={docRoom}
                  onChange={(e) => setDocRoom(e.target.value)}
                  placeholder="e.g. Suite 204"
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Physician Bio</label>
                <textarea
                  rows={3}
                  value={docBio}
                  onChange={(e) => setDocBio(e.target.value)}
                  placeholder="Clinical experience, background, special focus..."
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddDoctorModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDoctor}
                  className="px-5 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingDoctor ? 'Saving...' : 'Save Doctor Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
