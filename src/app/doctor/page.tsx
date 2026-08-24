'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  Stethoscope,
  Clock,
  User,
  Calendar,
  Sparkles,
  AlertTriangle,
  FileCheck,
  CheckCircle2,
  Plus,
  Trash2,
  Send,
  RefreshCw,
  HelpCircle,
  Pill,
  History,
  Activity,
} from 'lucide-react';
import { format } from 'date-fns';

export default function DoctorPortal() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'UPCOMING' | 'COMPLETED' | 'ALL'>('UPCOMING');

  // Consultation Modal State
  const [activeConsultationApp, setActiveConsultationApp] = useState<any | null>(null);
  const [doctorNotes, setDoctorNotes] = useState('');
  const [medications, setMedications] = useState<
    Array<{ name: string; dosage: string; frequency: string; duration_days: string }>
  >([{ name: '', dosage: '', frequency: 'ONCE_DAILY', duration_days: '7' }]);
  const [submittingConsultation, setSubmittingConsultation] = useState(false);
  const [consultationSuccess, setConsultationSuccess] = useState<any | null>(null);

  const fetchDoctorAppointments = () => {
    setLoading(true);
    fetch('/api/appointments')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setAppointments(data.appointments);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDoctorAppointments();
  }, [user]);

  const handleAddMedicationRow = () => {
    setMedications([
      ...medications,
      { name: '', dosage: '', frequency: 'ONCE_DAILY', duration_days: '7' },
    ]);
  };

  const handleRemoveMedicationRow = (index: number) => {
    setMedications(medications.filter((_, i) => i !== index));
  };

  const handleMedicationChange = (index: number, field: string, value: string) => {
    const updated = [...medications];
    (updated[index] as any)[field] = value;
    setMedications(updated);
  };

  const handleOpenConsultation = (app: any) => {
    setActiveConsultationApp(app);
    setDoctorNotes('');
    setMedications([{ name: '', dosage: '', frequency: 'ONCE_DAILY', duration_days: '7' }]);
    setConsultationSuccess(null);
  };

  const handleSubmitConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorNotes.trim() || !activeConsultationApp) return;

    setSubmittingConsultation(true);

    try {
      const validMeds = medications.filter((m) => m.name.trim() !== '');

      const res = await fetch('/api/doctor/visit-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId: activeConsultationApp.id,
          doctorNotes,
          medications: validMeds,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setConsultationSuccess(data);
        fetchDoctorAppointments();
      } else {
        alert(data.error || 'Failed to submit visit notes');
      }
    } catch (e: any) {
      alert(e.message || 'Submission error');
    } finally {
      setSubmittingConsultation(false);
    }
  };

  const filteredAppointments = appointments.filter((app) => {
    if (activeFilter === 'UPCOMING') return app.status === 'CONFIRMED';
    if (activeFilter === 'COMPLETED') return app.status === 'COMPLETED';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Physician Clinical Workstation</h1>
            <p className="text-xs text-slate-500">
              Logged in as <strong className="text-slate-800">{user?.name || 'Dr. Jenkins'}</strong> • Real-time AI Pre-Visit Triage & Consultation Desk
            </p>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveFilter('UPCOMING')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeFilter === 'UPCOMING'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Upcoming ({appointments.filter((a) => a.status === 'CONFIRMED').length})
            </button>
            <button
              onClick={() => setActiveFilter('COMPLETED')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeFilter === 'COMPLETED'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Completed ({appointments.filter((a) => a.status === 'COMPLETED').length})
            </button>
            <button
              onClick={() => setActiveFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeFilter === 'ALL'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Records ({appointments.length})
            </button>
          </div>

          <button
            onClick={fetchDoctorAppointments}
            className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition border border-slate-200"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Appointments List with AI Pre-Visit Briefings (FR-13, FR-20) */}
      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading clinical schedule...</div>
      ) : filteredAppointments.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-xs text-slate-500 shadow-sm">
          No appointments found under the selected filter.
        </div>
      ) : (
        <div className="space-y-6">
          {filteredAppointments.map((app) => {
            let aiSummary: any = null;
            if (app.symptom_form?.llm_summary) {
              try {
                aiSummary = JSON.parse(app.symptom_form.llm_summary);
              } catch (e) {
                aiSummary = null;
              }
            }

            const urgency = (app.symptom_form?.urgency_level || aiSummary?.urgency_level || 'LOW').toUpperCase();
            const isHighUrgency = urgency === 'HIGH';
            const isMediumUrgency = urgency === 'MEDIUM';

            return (
              <div
                key={app.id}
                className={`bg-white rounded-2xl border transition-all duration-200 p-6 shadow-sm ${
                  isHighUrgency && app.status === 'CONFIRMED'
                    ? 'border-red-300 ring-2 ring-red-100'
                    : 'border-slate-200 hover:border-blue-300'
                }`}
              >
                {/* Top Row: Patient Info & Timing */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm">
                      {app.patient.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 text-sm">{app.patient.name}</h3>
                        {/* Urgency Badge (FR-13, FR-20) */}
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md flex items-center gap-1 ${
                            isHighUrgency
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : isMediumUrgency
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {isHighUrgency && <AlertTriangle className="w-3 h-3 text-red-600" />}
                          Urgency: {urgency}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {app.patient.email} • {app.patient.phone || 'No phone'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <div className="text-right">
                      <p className="font-semibold text-slate-900">
                        {format(new Date(app.slot_start), 'EEEE, MMMM do')}
                      </p>
                      <p className="text-slate-500">
                        {format(new Date(app.slot_start), 'hh:mm a')} - {format(new Date(app.slot_end), 'hh:mm a')}
                      </p>
                    </div>

                    {app.status === 'CONFIRMED' && (
                      <button
                        onClick={() => handleOpenConsultation(app)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-1.5"
                      >
                        <FileCheck className="w-4 h-4" /> Start Consultation
                      </button>
                    )}
                    {app.status === 'COMPLETED' && (
                      <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-lg flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                      </span>
                    )}
                  </div>
                </div>

                {/* Middle: AI Pre-Visit Symptom Intelligence Card (FR-13, FR-20) */}
                <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Raw Patient Symptoms */}
                  <div className="lg:col-span-5 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
                    <span className="font-bold text-slate-700 block">Patient-Reported Symptoms:</span>
                    <p className="text-slate-600 leading-relaxed italic">
                      "{app.symptom_form?.symptoms_text || 'No symptoms submitted.'}"
                    </p>
                  </div>

                  {/* AI Synthesized Intelligence */}
                  <div className="lg:col-span-7 bg-blue-50/50 p-4 rounded-xl border border-blue-100 text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-blue-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-blue-600" /> AI Pre-Visit Clinical Briefing
                      </span>
                      <span className="text-[10px] text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md font-medium">
                        Structured Context
                      </span>
                    </div>

                    <div>
                      <span className="font-semibold text-slate-800">Chief Complaint: </span>
                      <span className="text-slate-700">{aiSummary?.chief_complaint || 'General consultation'}</span>
                    </div>

                    {/* Suggested Diagnostic Questions (FR-13, FR-20) */}
                    {aiSummary?.suggested_questions && aiSummary.suggested_questions.length > 0 && (
                      <div>
                        <span className="font-semibold text-slate-800 block mb-1">
                          3 AI-Suggested Diagnostic Questions:
                        </span>
                        <ul className="space-y-1 pl-4 list-disc text-slate-700 text-[11px]">
                          {aiSummary.suggested_questions.map((q: string, qIdx: number) => (
                            <li key={qIdx} className="leading-snug">{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* If Completed, show visit notes */}
                {app.visit_note && (
                  <div className="mt-4 p-4 bg-emerald-50/50 rounded-xl border border-emerald-200 text-xs space-y-2">
                    <span className="font-bold text-emerald-900">Recorded Doctor Clinical Notes:</span>
                    <p className="text-slate-700 leading-relaxed">{app.visit_note.doctor_notes}</p>
                    {app.visit_note.prescription && (
                      <p className="text-emerald-800 font-medium">
                        Prescription: {app.visit_note.prescription}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* POST-VISIT CONSULTATION MODAL (FR-14, FR-15, FR-21, FR-22) */}
      {activeConsultationApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            {/* Header */}
            <div className="bg-blue-600 p-6 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="text-lg font-bold">Complete Consultation & Submit Notes</h3>
                <p className="text-xs text-blue-100 mt-0.5">
                  Patient: {activeConsultationApp.patient.name} • {format(new Date(activeConsultationApp.slot_start), 'MMMM do, yyyy')}
                </p>
              </div>
              <button
                onClick={() => setActiveConsultationApp(null)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            {consultationSuccess ? (
              <div className="p-8 text-center space-y-6">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-slate-900">Consultation Completed & Synced!</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Clinical notes recorded, AI patient-friendly summary generated, and medication reminders scheduled.
                  </p>
                </div>

                {/* AI Summary Preview */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 text-left text-xs space-y-3">
                  <span className="font-bold text-blue-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-blue-600" /> Generated AI Patient-Friendly Summary:
                  </span>
                  <p className="text-slate-700 leading-relaxed">
                    {consultationSuccess.aiSummary?.summary || 'Summary generated.'}
                  </p>
                  <div className="pt-2 border-t border-slate-200">
                    <span className="font-semibold text-slate-800">Medication Schedule: </span>
                    <span className="text-slate-600">{consultationSuccess.aiSummary?.medication_schedule}</span>
                  </div>
                </div>

                <button
                  onClick={() => setActiveConsultationApp(null)}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm"
                >
                  Close & Return to Dashboard
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitConsultation} className="p-6 space-y-6">
                {/* Clinical Notes Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Clinical Findings, Diagnosis & Care Instructions: *
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    placeholder="e.g. Patient presents with acute bronchitis. Bilateral rhonchi on lung auscultation, no focal consolidation. Recommended rest, oral hydration, and prescribed Azithromycin 500mg daily for 5 days along with Salbutamol inhaler PRN for wheezing."
                    className="w-full p-3.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 leading-relaxed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    The AI will automatically convert this into plain English, structured instructions, and follow-up warnings for the patient.
                  </p>
                </div>

                {/* Prescription Builder (FR-11, FR-14) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Pill className="w-4 h-4 text-blue-600" /> Prescribed Medications (Auto-Generates Reminders)
                    </label>
                    <button
                      type="button"
                      onClick={handleAddMedicationRow}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg flex items-center gap-1 transition"
                    >
                      <Plus className="w-3 h-3" /> Add Medication
                    </button>
                  </div>

                  <div className="space-y-2">
                    {medications.map((med, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs items-center">
                        <div className="col-span-4">
                          <input
                            type="text"
                            placeholder="Medication Name (e.g. Amoxicillin)"
                            value={med.name}
                            onChange={(e) => handleMedicationChange(idx, 'name', e.target.value)}
                            className="w-full p-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                          />
                        </div>
                        <div className="col-span-2">
                          <input
                            type="text"
                            placeholder="Dosage (500mg)"
                            value={med.dosage}
                            onChange={(e) => handleMedicationChange(idx, 'dosage', e.target.value)}
                            className="w-full p-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                          />
                        </div>
                        <div className="col-span-3">
                          <select
                            value={med.frequency}
                            onChange={(e) => handleMedicationChange(idx, 'frequency', e.target.value)}
                            className="w-full p-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                          >
                            <option value="ONCE_DAILY">Once Daily</option>
                            <option value="TWICE_DAILY">Twice Daily</option>
                            <option value="EVERY_8_HOURS">Every 8 Hours</option>
                            <option value="AS_NEEDED">As Needed (PRN)</option>
                          </select>
                        </div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            placeholder="Days (7)"
                            value={med.duration_days}
                            onChange={(e) => handleMedicationChange(idx, 'duration_days', e.target.value)}
                            className="w-full p-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                          />
                        </div>
                        <div className="col-span-1 text-center">
                          {medications.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMedicationRow(idx)}
                              className="text-slate-400 hover:text-red-600 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveConsultationApp(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingConsultation}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-2 disabled:opacity-50"
                  >
                    {submittingConsultation ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Generating AI Summary...
                      </>
                    ) : (
                      <>
                        Submit Notes & Generate Care Plan <Send className="w-3.5 h-3.5" />
                      </>
                    )}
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
