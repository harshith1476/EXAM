import React from 'react';

interface HeaderProps {
  rightSlot?: React.ReactNode;
}

export function Header({ rightSlot }: HeaderProps) {
  return (
    <header className="w-full bg-white border-b border-slate-200 shadow-xs">
      <div className="w-full px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Left Corner: Vignan Logo */}
        <div className="flex items-center shrink-0">
          <img
            src="/vignan-logo.png"
            alt="Vignan's Foundation for Science, Technology & Research"
            className="h-12 sm:h-14 w-auto object-contain"
          />
        </div>

        {/* Center: VEAS | VIGNAN EXAM & ASSESSMENT SYSTEM | Faculty */}
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#113285]">
            VEAS
          </span>
          <div className="h-10 w-[2px] bg-[#113285]" />
          <div className="flex flex-col leading-tight text-[10px] sm:text-xs font-extrabold tracking-wide text-[#113285] uppercase">
            <span>VIGNAN</span>
            <span>EXAM &amp; ASSESSMENT</span>
            <span>SYSTEM</span>
          </div>
          <div className="hidden sm:block h-10 w-[1px] bg-slate-300 mx-1" />
          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Faculty
            </span>
            <span className="text-xs font-bold text-[#113285]">
              Ms. Sk. Sajida Sultana
            </span>
          </div>
        </div>

        {/* Right Corner: CSE Badge + Admin Info & Logout */}
        <div className="flex items-center gap-3">
          <div className="px-4 py-1.5 rounded-lg bg-[#eff6ff] border border-[#60a5fa] text-[#113285] font-bold text-sm tracking-wider">
            CSE
          </div>
          {rightSlot}
        </div>
      </div>
    </header>
  );
}
