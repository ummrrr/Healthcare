import React from 'react';
import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';
import { Activity, ShieldCheck, Heart, Sparkles, Clock, CheckCircle2, Lock } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-white text-slate-600 text-sm border-t border-slate-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Col 1 */}
          <div className="space-y-4 md:col-span-2">
            <BrandLogo size="md" />
            <p className="text-slate-500 text-xs leading-relaxed max-w-md mt-2">
              Next-generation clinical coordination platform with AI pre-visit triage, structured physician context briefs, patient-friendly consultation care plans, and resilient multi-channel synchronization.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-2">
              <span className="flex items-center gap-1.5 text-blue-700 font-medium">
                <CheckCircle2 className="w-4 h-4" /> 10-Min Reservation Hold
              </span>
              <span className="flex items-center gap-1.5 text-blue-700 font-medium">
                <Lock className="w-4 h-4" /> Double-Booking Safe
              </span>
              <span className="flex items-center gap-1.5 text-blue-700 font-medium">
                <Sparkles className="w-4 h-4" /> AI Diagnostics
              </span>
            </div>
          </div>

          {/* Col 2 */}
          <div>
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-3.5">Dedicated Portals</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/patient" className="text-slate-600 hover:text-blue-600 transition">Patient Portal & Booking</Link>
              </li>
              <li>
                <Link href="/doctor" className="text-slate-600 hover:text-blue-600 transition">Physician Consultation Desk</Link>
              </li>
              <li>
                <Link href="/admin" className="text-slate-600 hover:text-blue-600 transition">Clinic Administration & Leave</Link>
              </li>
            </ul>
          </div>

          {/* Col 3 */}
          <div>
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-3.5">Architecture & Protocols</h4>
            <ul className="space-y-2 text-xs text-slate-500">
              <li>Transactional Concurrency Lock</li>
              <li>10-Minute Hold Mechanism</li>
              <li>Doctor Leave Reschedule Cascade</li>
              <li>Exponential Backoff Retry Queue</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© 2026 ClinicaOS Health. Built with Next.js 14, TypeScript & Tailwind CSS.</p>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="text-slate-600 font-medium">All Microservices & Cron Workers Live</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
