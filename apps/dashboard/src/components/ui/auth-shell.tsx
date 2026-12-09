'use client';

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import BeamsBackground from '@/components/ui/beams-background';

/** Card used by the secondary auth pages, matching the login and register screens. */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <BeamsBackground>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-[400px]"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '0.5px solid rgba(217,119,6,0.3)',
          backdropFilter: 'blur(24px)',
          borderRadius: '16px',
          padding: '40px 36px',
        }}
      >
        <div className="flex justify-center mb-7">
          <img src="/logo-icon-dark.svg" alt="TradeStack" style={{ height: 36, width: 'auto' }} />
        </div>
        {children}
      </motion.div>
    </BeamsBackground>
  );
}
