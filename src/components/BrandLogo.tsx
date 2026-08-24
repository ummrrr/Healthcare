import React from 'react';

export default function BrandLogo({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Clean Clinical Medical Emblem */}
      <div className={`${iconSizes[size]} rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-600/20`}>
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white" xmlns="http://www.w3.org/2000/svg">
          {/* Medical Cross Geometry */}
          <path
            d="M9 3H15V9H21V15H15V21H9V15H3V9H9V3Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Center Caduceus / Health Pulse Core */}
          <path
            d="M7 12H9.5L11 8.5L13 15.5L14.5 12H17"
            stroke="#ffffff"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Clean Typography */}
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 leading-none">
          <span className={`font-black tracking-tight text-slate-900 ${textSizes[size]}`}>
            Clinica<span className="text-blue-600">OS</span>
          </span>
          <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
            Health
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-500 mt-0.5 tracking-tight">
          Clinical Appointment Platform
        </span>
      </div>
    </div>
  );
}
