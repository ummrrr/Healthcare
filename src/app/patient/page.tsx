'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Stethoscope,
  Search,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileText,
  Pill,
  CalendarCheck,
  XCircle,
  Download,
  RefreshCw,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';
import { format, parseISO, isAfter } from 'date-fns';

export default function PatientPortal() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'book' | 'appointments' | 'summaries' | 'medications'>('book');

  // Booking Flow States
  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<any | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [slotsData, setSlotsData] = useState<any | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<any | null>(null);

  // Slot Hold & Countdown States
  const [heldAppointmentId, setHeldAppointmentId] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<Date | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const [holdingSlot, setHoldingSlot] = useState(false);

  // Symptom Form State
  const [symptomsText, setSymptomsText] = useState('');
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3>(1); // 1: Select Slot, 2: Symptoms & Hold, 3: Confirmation
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<any | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Appointments, Summaries & Medications Lists
  const [myAppointments, setMyAppointments] = useState<any[]>([]);
  const [myMedications, setMyMedications] = useState<any[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);

  // Reschedule Modal State
  const [reschedulingAppointment, setReschedulingAppointment] = useState<any | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [rescheduleSlots, setRescheduleSlots] = useState<any[]>([]);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);
  const [selectedRescheduleSlot, setSelectedRescheduleSlot] = useState<any | null>(null);

  // Search & Filter
  const [specialtyFilter, setSpecialtyFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // 1. Fetch Doctors
  useEffect(() => {
    fetch('/api/doctors')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setDoctors(data.doctors);
          if (data.doctors.length > 0) {
            setSelectedDoctor(data.doctors[0]);
          }
        }
      });
  }, []);

  // 2. Fetch Slots whenever selectedDoctor or selectedDate changes
  useEffect(() => {
    if (selectedDoctor && selectedDate) {
      setLoadingSlots(true);
      fetch(`/api/slots?doctorId=${selectedDoctor.id}&date=${selectedDate}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setSlotsData(data);
          } else {
            setSlotsData(null);
          }
        })
        .catch((err) => console.error(err))
        .finally(() => setLoadingSlots(false));
    }
  }, [selectedDoctor, selectedDate]);

  // 3. Fetch User Appointments & Medications
  const refreshUserRecords = () => {
    if (!user) return;
    setLoadingLists(true);
    fetch('/api/appointments')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setMyAppointments(data.appointments);
      })
      .finally(() => setLoadingLists(false));

    fetch('/api/medications')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setMyMedications(data.reminders);
      });
  };

  useEffect(() => {
    refreshUserRecords();
  }, [user]);

  // 4. Timer for Slot Hold (10-minute hold countdown)
  useEffect(() => {
    if (!holdExpiresAt) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((holdExpiresAt.getTime() - Date.now()) / 1000));
      setSecondsRemaining(remaining);

      if (remaining === 0) {
        setHeldAppointmentId(null);
        setHoldExpiresAt(null);
        setBookingError('Your temporary 10-minute slot hold has expired. Please select a slot again.');
        setBookingStep(1);
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [holdExpiresAt]);

  // Handle Slot Click -> Place Temporary 10-minute Hold (FR-18)
  const handleSelectSlot = async (slot: any) => {
    if (!slot.is_available) return;
    setSelectedSlot(slot);
    setHoldingSlot(true);
    setBookingError(null);

    try {
      const res = await fetch('/api/slots/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorId: selectedDoctor.id,
          slotStart: slot.slot_start,
          slotEnd: slot.slot_end,
          holdDurationMinutes: 10,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || 'Failed to place hold on this slot. It may have just been taken.');
        setHoldingSlot(false);
        return;
      }

      setHeldAppointmentId(data.appointmentId);
      setHoldExpiresAt(new Date(data.heldUntil));
      setSecondsRemaining(10 * 60);
      setBookingStep(2); // Move to symptom intake step
    } catch (e: any) {
      setBookingError(e.message || 'Error placing hold');
    } finally {
      setHoldingSlot(false);
    }
  };

  // Handle Final Booking Submission with Symptoms (FR-8, FR-17, FR-20)
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptomsText.trim()) {
      setBookingError('Please enter your symptoms to assist the doctor with pre-visit context.');
      return;
    }

    setBookingSubmitting(true);
    setBookingError(null);

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId: heldAppointmentId,
          doctorId: selectedDoctor.id,
          slotStart: selectedSlot.slot_start,
          slotEnd: selectedSlot.slot_end,
          symptomsText,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || 'Booking failed');
        setBookingSubmitting(false);
        return;
      }

      setConfirmedBooking(data.appointment);
      setBookingStep(3); // Completed!
      refreshUserRecords();
    } catch (e: any) {
      setBookingError(e.message || 'An error occurred during booking');
    } finally {
      setBookingSubmitting(false);
    }
  };

  // Handle Cancel Appointment (FR-10)
  const handleCancelAppointment = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      const res = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CANCEL' }),
      });
      if (res.ok) {
        refreshUserRecords();
      }
    } catch (e) {
      console.error('Cancel failed', e);
    }
  };

  // Load Reschedule Slots
  const handleOpenReschedule = (app: any) => {
    setReschedulingAppointment(app);
    setSelectedRescheduleSlot(null);
    loadRescheduleSlots(app.doctor_id, rescheduleDate);
  };

  const loadRescheduleSlots = async (docId: string, date: string) => {
    setLoadingRescheduleSlots(true);
    try {
      const res = await fetch(`/api/slots?doctorId=${docId}&date=${date}`);
      const data = await res.json();
      if (data.success) {
        setRescheduleSlots(data.slots || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingRescheduleSlots(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!selectedRescheduleSlot || !reschedulingAppointment) return;

    try {
      const res = await fetch(`/api/appointments/${reschedulingAppointment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESCHEDULE',
          slotStart: selectedRescheduleSlot.slot_start,
          slotEnd: selectedRescheduleSlot.slot_end,
        }),
      });

      if (res.ok) {
        setReschedulingAppointment(null);
        refreshUserRecords();
      } else {
        const d = await res.json();
        alert(d.error || 'Reschedule failed');
      }
    } catch (e: any) {
      alert(e.message || 'Reschedule error');
    }
  };

  // Download iCal (.ics) file
  const downloadIcs = (app: any) => {
    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Healthcare Clinic//ClinicaOS Appointment//EN
BEGIN:VEVENT
UID:${app.id}@healthcare.local
DTSTAMP:${format(new Date(), "yyyyMMdd'T'HHmmss'Z'")}
DTSTART:${format(new Date(app.slot_start), "yyyyMMdd'T'HHmmss'Z'")}
DTEND:${format(new Date(app.slot_end), "yyyyMMdd'T'HHmmss'Z'")}
SUMMARY:Medical Appointment with Dr. ${app.doctor.user.name}
DESCRIPTION:Consultation for ${app.doctor.specialisation}
LOCATION:Healthcare Clinic Suite
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `appointment-${app.id.slice(0, 8)}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSpec = specialtyFilter === 'All' || doc.specialisation.includes(specialtyFilter);
    const matchesSearch =
      doc.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.specialisation.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSpec && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Patient Portal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <CalendarIcon className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Patient Consultation Desk</h1>
              <p className="text-xs text-slate-500">
                Welcome back, <span className="font-semibold text-slate-800">{user?.name || 'Patient'}</span> ({user?.email || 'patient.john@example.com'})
              </p>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold overflow-x-auto">
          <button
            onClick={() => setActiveTab('book')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'book'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarCheck className="w-4 h-4" /> Book Appointment
          </button>

          <button
            onClick={() => {
              setActiveTab('appointments');
              refreshUserRecords();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'appointments'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4" /> My Appointments ({myAppointments.length})
          </button>

          <button
            onClick={() => {
              setActiveTab('summaries');
              refreshUserRecords();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'summaries'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" /> AI Care Summaries
          </button>

          <button
            onClick={() => {
              setActiveTab('medications');
              refreshUserRecords();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition ${
              activeTab === 'medications'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pill className="w-4 h-4" /> Medication Reminders ({myMedications.filter((m) => m.status === 'ACTIVE').length})
          </button>
        </div>
      </div>

      {/* ======================= TAB 1: BOOK APPOINTMENT ======================= */}
      {activeTab === 'book' && (
        <div className="space-y-6">
          {/* Booking Progress Stepper */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between max-w-2xl mx-auto">
            <div className={`flex items-center gap-2 text-xs font-semibold ${bookingStep >= 1 ? 'text-blue-600' : 'text-slate-400'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${bookingStep >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>1</span>
              <span>Select Specialist & Slot</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300" />
            <div className={`flex items-center gap-2 text-xs font-semibold ${bookingStep >= 2 ? 'text-blue-600' : 'text-slate-400'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${bookingStep >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>2</span>
              <span>Symptoms & 10m Hold</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300" />
            <div className={`flex items-center gap-2 text-xs font-semibold ${bookingStep === 3 ? 'text-blue-600' : 'text-slate-400'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${bookingStep === 3 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>3</span>
              <span>Confirmed</span>
            </div>
          </div>

          {bookingError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{bookingError}</span>
            </div>
          )}

          {/* STEP 1: Select Doctor & Dynamic Slots */}
          {bookingStep === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Doctor Selection */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-blue-600" /> 1. Choose a Doctor
                  </h3>

                  {/* Search and Specialty Filter */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search doctor name..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                      />
                    </div>
                    <select
                      value={specialtyFilter}
                      onChange={(e) => setSpecialtyFilter(e.target.value)}
                      className="w-full p-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                    >
                      <option value="All">All Specialisations</option>
                      <option value="Cardiology">Cardiology</option>
                      <option value="Dermatology">Dermatology</option>
                      <option value="General Medicine">General Medicine</option>
                      <option value="Pediatrics">Pediatrics</option>
                    </select>
                  </div>

                  {/* Doctor List */}
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {filteredDoctors.map((doc) => {
                      const isSelected = selectedDoctor?.id === doc.id;
                      return (
                        <div
                          key={doc.id}
                          onClick={() => setSelectedDoctor(doc)}
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-500'
                              : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-bold text-slate-900 text-xs">{doc.user.name}</h4>
                              <p className="text-[11px] text-blue-700 font-semibold">{doc.specialisation}</p>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                              {doc.slot_duration_mins} min
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                            {doc.bio}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Date & Dynamic Slots Selection */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" /> 2. Select Date & Time Slot
                    </h3>

                    {/* Date Picker */}
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-600 font-medium">Date:</label>
                      <input
                        type="date"
                        min={new Date().toISOString().split('T')[0]}
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                      />
                    </div>
                  </div>

                  {/* Doctor Info Header */}
                  {selectedDoctor && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-500">Booking for: </span>
                        <strong className="text-slate-800">{selectedDoctor.user.name}</strong> ({selectedDoctor.specialisation})
                      </div>
                      <span className="text-blue-700 font-semibold">
                        Consultation: {selectedDoctor.slot_duration_mins} mins
                      </span>
                    </div>
                  )}

                  {/* Slots Loading State */}
                  {loadingSlots ? (
                    <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-blue-600" /> Generating dynamic available slots...
                    </div>
                  ) : slotsData?.is_on_leave ? (
                    <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-2">
                      <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
                      <h4 className="text-sm font-bold text-amber-800">Doctor is on Scheduled Leave</h4>
                      <p className="text-xs text-amber-700">
                        {slotsData.leave_reason || 'Dr. ' + selectedDoctor?.user.name + ' is unavailable on this date.'}
                      </p>
                      <p className="text-xs text-slate-500">Please choose another date or consult another doctor.</p>
                    </div>
                  ) : slotsData?.slots && slotsData.slots.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
                        <span>Available Dynamic Slots for {format(parseISO(selectedDate), 'EEEE, MMM do')}:</span>
                        <span className="text-blue-600 font-semibold">
                          {slotsData.slots.filter((s: any) => s.is_available).length} slots open
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {slotsData.slots.map((slot: any, idx: number) => {
                          const isAvail = slot.is_available;
                          return (
                            <button
                              key={idx}
                              disabled={!isAvail || holdingSlot}
                              onClick={() => handleSelectSlot(slot)}
                              className={`p-2.5 rounded-xl border text-xs font-semibold transition flex flex-col items-center justify-center gap-1 ${
                                isAvail
                                  ? 'border-blue-200 bg-blue-50/50 hover:bg-blue-600 hover:text-white hover:border-blue-600 text-blue-900 shadow-xs'
                                  : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed line-through opacity-60'
                              }`}
                            >
                              <span>{slot.formatted_time.split(' - ')[0]}</span>
                              <span className="text-[10px] font-normal opacity-80">
                                {isAvail ? 'Available' : 'Booked'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      No consultation slots configured for this day. Please pick a working weekday.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Symptom Intake Form & 10-Minute Hold Timer (FR-8, FR-18) */}
          {bookingStep === 2 && (
            <div className="max-w-2xl mx-auto space-y-6">
              {/* 10-Minute Temporary Hold Banner */}
              <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white p-4 rounded-2xl shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 animate-pulse" />
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider">Slot Temporarily Reserved (10-Min Hold)</h4>
                    <p className="text-xs opacity-90">
                      {format(new Date(selectedSlot.slot_start), 'EEEE, MMM do')} at {format(new Date(selectedSlot.slot_start), 'hh:mm a')}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-lg font-mono font-extrabold bg-amber-700/60 px-3 py-1 rounded-lg">
                    {Math.floor(secondsRemaining / 60)}:{(secondsRemaining % 60).toString().padStart(2, '0')}
                  </span>
                  <p className="text-[10px] opacity-80 mt-0.5">Expires in</p>
                </div>
              </div>

              {/* Symptom Intake Form */}
              <form onSubmit={handleConfirmBooking} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-blue-600" /> Share Your Symptoms Ahead of Visit
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Our AI assistant synthesizes this into a structured clinical briefing for Dr. {selectedDoctor?.user.name} before you enter the consultation room.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Describe your symptoms, duration, and any triggers: *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={symptomsText}
                    onChange={(e) => setSymptomsText(e.target.value)}
                    placeholder="e.g. Sharp pain in lower back after lifting heavy box 2 days ago, radiating down right leg. Worse when sitting, mild relief when lying flat."
                    className="w-full p-3 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Include how long you have felt this way and any medications already taken.
                  </p>
                </div>

                {/* Appointment Summary Box */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Doctor:</span>
                    <strong className="text-slate-800">Dr. {selectedDoctor?.user.name} ({selectedDoctor?.specialisation})</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Date & Time:</span>
                    <strong className="text-slate-800">
                      {format(new Date(selectedSlot.slot_start), 'EEEE, MMMM do, yyyy')} at {format(new Date(selectedSlot.slot_start), 'hh:mm a')}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Location:</span>
                    <span className="text-slate-700">{selectedDoctor?.room_number || 'Clinic Consultation Room'}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingStep(1);
                      setHeldAppointmentId(null);
                      setHoldExpiresAt(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
                  >
                    ← Change Slot
                  </button>

                  <button
                    type="submit"
                    disabled={bookingSubmitting}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2 disabled:opacity-50"
                  >
                    {bookingSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Confirming & Analyzing...
                      </>
                    ) : (
                      <>
                        Confirm Appointment Booking <CheckCircle2 className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* STEP 3: Booking Success Screen (FR-9, FR-20, FR-26) */}
          {bookingStep === 3 && confirmedBooking && (
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl border border-blue-200 shadow-md text-center space-y-6">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">Appointment Successfully Confirmed!</h3>
                <p className="text-xs text-slate-500 mt-1">
                  A confirmation email and Google Calendar invitation have been dispatched to your email.
                </p>
              </div>

              {/* Booking Reference Card */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 text-left text-xs space-y-3">
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Booking Reference:</span>
                  <span className="font-mono font-bold text-blue-700">#{confirmedBooking.id.slice(0, 8)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Doctor:</span>
                  <strong className="text-slate-800">Dr. {confirmedBooking.doctor?.user?.name || selectedDoctor?.user.name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Specialisation:</span>
                  <span className="text-slate-700">{confirmedBooking.doctor?.specialisation || selectedDoctor?.specialisation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date & Time:</span>
                  <strong className="text-slate-800">
                    {format(new Date(confirmedBooking.slot_start), 'EEEE, MMMM do, yyyy')} at {format(new Date(confirmedBooking.slot_start), 'hh:mm a')}
                  </strong>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => downloadIcs(confirmedBooking)}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-sm transition"
                >
                  <Download className="w-4 h-4" /> Download .ics Calendar Invite
                </button>

                <button
                  onClick={() => {
                    setActiveTab('appointments');
                    setBookingStep(1);
                    setConfirmedBooking(null);
                  }}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-sm transition"
                >
                  View My Appointments <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================= TAB 2: MY APPOINTMENTS ======================= */}
      {activeTab === 'appointments' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Your Appointment History & Upcoming Visits</h2>
            <button
              onClick={refreshUserRecords}
              className="p-2 text-xs text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg flex items-center gap-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loadingLists ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading your appointments...</div>
          ) : myAppointments.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-3 shadow-sm">
              <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-700">No Appointments Found</h4>
              <p className="text-xs text-slate-500">You haven't scheduled any consultations yet.</p>
              <button
                onClick={() => setActiveTab('book')}
                className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-xl hover:bg-blue-700 transition inline-block"
              >
                Schedule Your First Appointment
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myAppointments.map((app) => {
                const isUpcoming = app.status === 'CONFIRMED';
                const isNeedsReschedule = app.status === 'NEEDS_RESCHEDULE';
                const isCompleted = app.status === 'COMPLETED';
                const isCancelled = app.status === 'CANCELLED';

                return (
                  <div
                    key={app.id}
                    className={`bg-white rounded-2xl border p-5 space-y-4 shadow-sm transition ${
                      isNeedsReschedule
                        ? 'border-amber-400 bg-amber-50/20'
                        : isUpcoming
                        ? 'border-blue-200'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ${
                            isUpcoming
                              ? 'bg-blue-100 text-blue-800'
                              : isNeedsReschedule
                              ? 'bg-amber-100 text-amber-800 animate-pulse'
                              : isCompleted
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {app.status.replace('_', ' ')}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900">Dr. {app.doctor.user.name}</h4>
                        <p className="text-xs text-blue-700 font-semibold">{app.doctor.specialisation}</p>
                      </div>

                      <span className="text-[11px] font-mono text-slate-400">#{app.id.slice(0, 6)}</span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1.5 text-slate-700 border border-slate-100">
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>{format(new Date(app.slot_start), 'EEEE, MMMM do, yyyy')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{format(new Date(app.slot_start), 'hh:mm a')} - {format(new Date(app.slot_end), 'hh:mm a')}</span>
                      </div>
                    </div>

                    {isNeedsReschedule && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                        <strong>Doctor on leave: Reschedule Needed</strong>
                        <p className="text-[11px] leading-relaxed">
                          Your doctor is unavailable on this date. Please pick another slot below.
                        </p>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <button
                        onClick={() => downloadIcs(app)}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> .ics
                      </button>

                      <div className="flex items-center gap-2">
                        {(isUpcoming || isNeedsReschedule) && (
                          <>
                            <button
                              onClick={() => handleOpenReschedule(app)}
                              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs rounded-lg transition"
                            >
                              Reschedule
                            </button>
                            <button
                              onClick={() => handleCancelAppointment(app.id)}
                              className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs rounded-lg transition"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {isCompleted && (
                          <button
                            onClick={() => setActiveTab('summaries')}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs rounded-lg transition"
                          >
                            View Care Plan
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================= TAB 3: AI CARE SUMMARIES ======================= */}
      {activeTab === 'summaries' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Post-Visit Summaries & Patient Care Plans</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clear, jargon-free medical explanations generated directly from your physician's clinical notes.
            </p>
          </div>

          {myAppointments.filter((a) => a.visit_note).length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-xs text-slate-500 shadow-sm">
              No post-visit summaries recorded yet. Summaries are automatically generated once your doctor completes a consultation.
            </div>
          ) : (
            <div className="space-y-6">
              {myAppointments
                .filter((a) => a.visit_note)
                .map((app) => {
                  let aiSummary: any = null;
                  try {
                    if (app.visit_note.llm_patient_summary) {
                      aiSummary = JSON.parse(app.visit_note.llm_patient_summary);
                    }
                  } catch (e) {
                    aiSummary = { summary: app.visit_note.llm_patient_summary };
                  }

                  return (
                    <div key={app.id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                        <div>
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                            Consultation Summary
                          </span>
                          <h3 className="text-base font-bold text-slate-900 mt-1">
                            Dr. {app.doctor.user.name} ({app.doctor.specialisation})
                          </h3>
                        </div>
                        <span className="text-xs text-slate-500">
                          {format(new Date(app.slot_start), 'MMMM do, yyyy')}
                        </span>
                      </div>

                      {/* Care Card */}
                      <div className="bg-blue-50/50 p-5 rounded-xl border border-blue-100 space-y-4">
                        <div className="flex items-center gap-2 text-blue-900 font-bold text-xs">
                          <Sparkles className="w-4 h-4 text-blue-600" /> AI Patient-Friendly Care Breakdown
                        </div>

                        <div className="space-y-3 text-xs text-slate-800">
                          <div>
                            <span className="font-bold text-slate-900 block mb-1">Key Summary & Diagnosis:</span>
                            <p className="leading-relaxed">{aiSummary?.summary || 'Consultation completed.'}</p>
                          </div>

                          {aiSummary?.explanation && (
                            <div>
                              <span className="font-bold text-slate-900 block mb-1">Detailed Explanation:</span>
                              <p className="leading-relaxed text-slate-700">{aiSummary.explanation}</p>
                            </div>
                          )}

                          {aiSummary?.medication_schedule && (
                            <div className="p-3 bg-white rounded-lg border border-blue-200">
                              <span className="font-bold text-blue-900 block mb-1">💊 Medication Timetable:</span>
                              <p className="leading-relaxed">{aiSummary.medication_schedule}</p>
                            </div>
                          )}

                          {aiSummary?.follow_up_steps && (
                            <div>
                              <span className="font-bold text-slate-900 block mb-1">Next Steps & Watch-outs:</span>
                              <p className="leading-relaxed text-slate-700">{aiSummary.follow_up_steps}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ======================= TAB 4: MEDICATION REMINDERS ======================= */}
      {activeTab === 'medications' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your Active Prescription Reminders</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated notifications sent based on your prescribed medication schedule.
            </p>
          </div>

          {myMedications.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-xs text-slate-500 shadow-sm">
              No active medication reminders. Reminders are created when a doctor issues a prescription during your visit.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myMedications.map((med) => (
                <div key={med.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{med.medication}</h4>
                      <p className="text-xs text-blue-700 font-semibold">{med.dosage || 'Standard Dosage'}</p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        med.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {med.status}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1.5 text-slate-600 border border-slate-100">
                    <p>Frequency: <strong>{med.frequency.replace(/_/g, ' ')}</strong></p>
                    <p>Next Scheduled Reminder: <strong>{format(new Date(med.next_reminder_at), 'EEEE, MMM do at hh:mm a')}</strong></p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {reschedulingAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-5 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Reschedule Consultation</h3>
              <button
                onClick={() => setReschedulingAppointment(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pick New Date</label>
                <input
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={rescheduleDate}
                  onChange={(e) => {
                    setRescheduleDate(e.target.value);
                    loadRescheduleSlots(reschedulingAppointment.doctor_id, e.target.value);
                  }}
                  className="w-full p-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Available Slots</label>
                {loadingRescheduleSlots ? (
                  <div className="py-6 text-center text-xs text-slate-400">Loading open slots...</div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {rescheduleSlots.filter((s) => s.is_available).map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedRescheduleSlot(s)}
                        className={`p-2 rounded-lg border text-xs font-semibold transition ${
                          selectedRescheduleSlot?.slot_start === s.slot_start
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-blue-50/50 text-blue-900 hover:bg-blue-100 border-blue-200'
                        }`}
                      >
                        {s.formatted_time}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setReschedulingAppointment(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                disabled={!selectedRescheduleSlot}
                onClick={handleConfirmReschedule}
                className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
