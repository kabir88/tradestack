import type { ReactNode } from 'react';

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px] bg-white rounded-2xl shadow-2xl px-8 py-10">
        <div className="flex justify-center mb-6">
          <div className="w-10 h-10 bg-[#D97706] rounded-lg flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
              <path d="M2 16c0 0 2-2 5-2s6 3 9 3 5-2 5-2" />
              <path d="M2 16c1-4 4-7 8-8l1 3" />
              <path d="M10 11l3-3 2 2 3-4" />
            </svg>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
