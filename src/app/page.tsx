'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import BrandLogo from '@/components/BrandLogo';
import {
  Calendar,
  Stethoscope,
  Shield,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  Lock,
  HeartPulse,
  BrainCircuit,
  BellRing,
  UserCheck,
  Search,
  Zap,
  Activity,
  CalendarCheck,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';

export default function HomePage() {
  const { user, quickSwitch } = useAuth();
  const router = useRouter();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');

  useEffect(() => {
    fetch('/api/doctors')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.doctors) {
          setDoctors(data.doctors);
        }
      })
      .catch((err) => console.error('Failed to load doctors', err));
  }, []);

  const handlePortalLaunch = async (role: 'PATIENT' | 'DOCTOR' | 'ADMIN', path: string) => {
    if (!user || user.role !== role) {
      await quickSwitch(role);
    }
    router.push(path);
  };

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSearch =
      doc.user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.specialisation.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSpec =
      selectedSpecialty === 'All' || doc.specialisation.includes(selectedSpecialty);
    return matchesSearch && matchesSpec;
  });

  return (
    <div className="space-y-20 pb-20 bg-slate-50">
      {/* Light Theme Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-slate-50 to-white text-slate-900 pt-16 pb-24 px-4 sm:px-6 lg:px-8 border-b border-slate-200">
        {/* Subtle Geometric Background Pattern */}
        <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(#1e3a8a_1px,transparent_1px)] [background-size:24px_24px]"></div>
        
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-blue-600"></span>
              <span>Intelligent Healthcare Appointment & Follow-up Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 leading-[1.15]">
              Unified Clinical Portals for{' '}
              <span className="text-blue-600">
                Patients, Doctors & Staff
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-normal max-w-2xl mx-auto">
              Eliminate double-booking conflicts with transactional locking, empower physicians with structured pre-visit AI briefs, and keep patient follow-ups synchronized across email & Google Calendar.
            </p>

            {/* Live Trust Metrics Strip */}
            <div className="pt-2 pb-2 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-slate-800">10-Min Temporary Hold</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-slate-800">Transactional Concurrency Lock</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-slate-800">LLM Pre & Post Visit Triage</span>
              </div>
              <div className="flex items-center gap-1.5">
                <BellRing className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-slate-800">Leave Reschedule Cascade</span>
              </div>
            </div>

            {/* THREE CRISP LIGHT CLINICAL PORTAL CARDS */}
            <div className="pt-8 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto text-left">
              {/* 1. PATIENT PORTAL CARD */}
              <div className="rounded-2xl bg-white border border-slate-200 p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:border-blue-400 group shadow-sm">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    {/* Clinical Vector Emblem */}
                    <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition duration-200">
                      <Calendar className="w-6 h-6" />
                    </div>

                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                      Patient Access
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition">
                    Patient Portal
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Search specialists, reserve dynamic time slots with a 10-minute hold lock, submit symptoms, and view post-visit care plans.
                  </p>

                  {/* Feature Checklist */}
                  <div className="mt-5 space-y-2 pt-4 border-t border-slate-100 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>10-Minute Temporary Slot Hold</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Google Calendar (.ics) & Email Invites</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Patient-Friendly AI Care Plans</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handlePortalLaunch('PATIENT', '/patient')}
                  className="mt-6 w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition duration-200 shadow-sm shadow-blue-600/20"
                >
                  Enter as Patient <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* 2. DOCTOR PORTAL CARD */}
              <div className="rounded-2xl bg-white border border-slate-200 p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:border-blue-400 group shadow-sm">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    {/* Clinical Vector Emblem */}
                    <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition duration-200">
                      <Stethoscope className="w-6 h-6" />
                    </div>

                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                      Physician Desk
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition">
                    Doctor Portal
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Review AI pre-visit urgency briefs with diagnostic questions, submit clinical notes, and auto-generate medication reminders.
                  </p>

                  {/* Feature Checklist */}
                  <div className="mt-5 space-y-2 pt-4 border-t border-slate-100 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Pre-Visit Urgency & Diagnostic Questions</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Prescription Builder & Dosage Scheduler</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Automated Medication Reminder Worker</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handlePortalLaunch('DOCTOR', '/doctor')}
                  className="mt-6 w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition duration-200 shadow-sm shadow-blue-600/20"
                >
                  Enter as Doctor <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* 3. ADMIN PORTAL CARD */}
              <div className="rounded-2xl bg-white border border-slate-200 p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:border-blue-400 group shadow-sm">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    {/* Clinical Vector Emblem */}
                    <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition duration-200">
                      <Shield className="w-6 h-6" />
                    </div>

                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                      Administration
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition">
                    Admin Portal
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Onboard physicians, customize slot durations (15–60m), schedule doctor leave with automatic patient reschedule cascades, and inspect retry logs.
                  </p>

                  {/* Feature Checklist */}
                  <div className="mt-5 space-y-2 pt-4 border-t border-slate-100 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Doctor Working Hours & Slot Config</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Automated Leave Conflict Reschedule</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span>Notification Retry Queue & Audit Logs</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handlePortalLaunch('ADMIN', '/admin')}
                  className="mt-6 w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition duration-200 shadow-sm shadow-blue-600/20"
                >
                  Enter as Admin <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Pillar Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
            System Reliability & Architecture
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3">
            Engineered for Concurrency Safety & Clinical Clarity
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Built strictly to eliminate scheduling conflicts and bridge communication gaps between patients and clinical teams.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Double-Booking Lock</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Database-level unique constraints and transactional isolation prevent simultaneous slot collisions under concurrent requests.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">AI Pre & Post Visit</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Synthesizes symptom urgency and diagnostic questions for physicians, while converting clinical notes into plain-English patient summaries.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">10-Min Temporary Hold</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Guarantees patients an exclusive reservation while submitting symptom forms, with automatic expiry releasing slots.
            </p>
          </div>

          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Leave & Retry Queue</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Doctor leave triggers automatic patient notification cascades. Background workers retry failed emails with exponential backoff.
            </p>
          </div>
        </div>
      </section>

      {/* Available Specialists Directory Showcase (Clean Light Design) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <HeartPulse className="w-6 h-6 text-blue-600" />
                Featured Clinical Specialists
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Browse active practitioners and explore dynamic real-time slot availability.
              </p>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search doctor or specialty..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
                />
              </div>

              <select
                value={selectedSpecialty}
                onChange={(e) => setSelectedSpecialty(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="All">All Specialties</option>
                <option value="Cardiology">Cardiology</option>
                <option value="Dermatology">Dermatology</option>
                <option value="General Medicine">General Medicine</option>
                <option value="Pediatrics">Pediatrics</option>
              </select>
            </div>
          </div>

          {/* Doctor Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredDoctors.map((doc) => (
              <div
                key={doc.id}
                className="bg-slate-50/50 border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-blue-400 hover:bg-white transition group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base group-hover:text-blue-600 transition">
                        {doc.user.name}
                      </h3>
                      <span className="inline-block text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md mt-1">
                        {doc.specialisation}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                      {doc.slot_duration_mins}m slots
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-3 mb-4 leading-relaxed">
                    {doc.bio || 'Experienced clinician providing personalized patient-centered medical care.'}
                  </p>

                  <div className="text-[11px] text-slate-500 space-y-1 mb-4">
                    <p>📍 Location: {doc.room_number || 'Clinic Consultation Room'}</p>
                    <p>🕒 Hours: Mon-Fri Consultation Schedule</p>
                  </div>
                </div>

                <button
                  onClick={() => handlePortalLaunch('PATIENT', `/patient?doctor=${doc.id}`)}
                  className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-sm shadow-blue-600/20"
                >
                  Book Consultation <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
