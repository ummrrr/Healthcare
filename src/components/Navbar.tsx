'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import BrandLogo from '@/components/BrandLogo';
import {
  Calendar,
  Shield,
  Stethoscope,
  LogOut,
  LogIn,
  UserPlus,
  Sparkles,
  ChevronDown,
  User,
} from 'lucide-react';
import AuthModal from './AuthModal';

export default function Navbar() {
  const { user, logout, quickSwitch } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [isSwitching, setIsSwitching] = useState(false);

  const handleQuickSwitch = async (role: 'ADMIN' | 'DOCTOR' | 'PATIENT') => {
    setIsSwitching(true);
    await quickSwitch(role);
    setIsSwitching(false);
    if (role === 'ADMIN') router.push('/admin');
    else if (role === 'DOCTOR') router.push('/doctor');
    else router.push('/patient');
  };

  const navLinks = [
    { name: 'Patient Portal', href: '/patient', icon: Calendar, role: 'PATIENT' },
    { name: 'Doctor Portal', href: '/doctor', icon: Stethoscope, role: 'DOCTOR' },
    { name: 'Admin Portal', href: '/admin', icon: Shield, role: 'ADMIN' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        {/* Main Navbar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand Logo */}
            <Link href="/" className="flex items-center">
              <BrandLogo size="md" />
            </Link>

            {/* Portal Navigation Links */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.filter(link => user && link.role === user.role).map((link) => {
                const Icon = link.icon;
                const isActive = pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 shadow-xs border border-blue-200'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                    {link.name}
                  </Link>
                );
              })}
            </nav>

            {/* Right Side: User Profile / Auth */}
            <div className="flex items-center gap-3">
              {user ? (
                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <p className="text-xs font-bold text-slate-900 leading-none">{user.name}</p>
                    <span
                      className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full mt-1 ${
                        user.role === 'ADMIN'
                          ? 'bg-purple-100 text-purple-700 border border-purple-200'
                          : user.role === 'DOCTOR'
                          ? 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                          : 'bg-blue-100 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {user.role}
                    </span>
                  </div>

                  <button
                    onClick={logout}
                    title="Log Out"
                    className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setAuthMode('login');
                      setShowAuthModal(true);
                    }}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-blue-600 px-3.5 py-2 rounded-xl hover:bg-slate-100 transition"
                  >
                    <LogIn className="w-4 h-4" /> Sign In
                  </button>
                  <button
                    onClick={() => {
                      setAuthMode('register');
                      setShowAuthModal(true);
                    }}
                    className="flex items-center gap-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl shadow-sm shadow-blue-600/20 transition"
                  >
                    <UserPlus className="w-4 h-4" /> Register
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Portal Navigation Bar */}
        {user && (
          <div className="md:hidden flex border-t border-slate-200 bg-slate-50 px-4 py-2 justify-around">
            {navLinks.filter(link => link.role === user.role).map((link) => {
              const Icon = link.icon;
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 text-xs py-1 px-2.5 rounded-lg ${
                    isActive ? 'bg-blue-100 text-blue-800 font-bold' : 'text-slate-600'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {link.name.replace(' Portal', '')}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Auth Modal */}
      {showAuthModal && (
        <AuthModal
          mode={authMode}
          onClose={() => setShowAuthModal(false)}
          onSwitchMode={(mode) => setAuthMode(mode)}
        />
      )}
    </>
  );
}
