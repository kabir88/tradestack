'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface Beam {
  x: number;
  angle: number;
  length: number;
  width: number;
  hue: number;
  baseOpacity: number;
  pulseOffset: number;
  driftSpeed: number;
}

function createBeam(canvasWidth: number, canvasHeight: number): Beam {
  return {
    x: Math.random() * canvasWidth,
    angle: (Math.random() - 0.5) * 24 * (Math.PI / 180),
    length: canvasHeight * (0.85 + Math.random() * 0.4),
    width: 45 + Math.random() * 75,
    hue: 25 + Math.random() * 20,
    baseOpacity: 0.08 + Math.random() * 0.12,
    pulseOffset: Math.random() * Math.PI * 2,
    driftSpeed: (Math.random() - 0.5) * 0.25,
  };
}

interface BeamsBackgroundProps {
  children: ReactNode;
  beamCount?: number;
}

export default function BeamsBackground({ children, beamCount = 10 }: BeamsBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const beamsRef = useRef<Beam[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function resize() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      beamsRef.current = Array.from({ length: beamCount }, () =>
        createBeam(canvas.width, canvas.height)
      );
    }

    resize();
    window.addEventListener('resize', resize);

    let startTime: number | null = null;

    function draw(timestamp: number) {
      if (!canvas || !ctx) return;
      if (!startTime) startTime = timestamp;
      const t = (timestamp - startTime) / 1000;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const beam of beamsRef.current) {
        beam.x += beam.driftSpeed;
        if (beam.x < -beam.width) beam.x = canvas.width + beam.width;
        if (beam.x > canvas.width + beam.width) beam.x = -beam.width;

        const opacity = beam.baseOpacity * (0.5 + 0.5 * Math.sin(t * 0.4 + beam.pulseOffset));

        ctx.save();
        ctx.translate(beam.x, 0);
        ctx.rotate(beam.angle);

        const grad = ctx.createLinearGradient(0, 0, 0, beam.length);
        grad.addColorStop(0, `hsla(${beam.hue}, 90%, 55%, 0)`);
        grad.addColorStop(0.1, `hsla(${beam.hue}, 90%, 55%, ${opacity})`);
        grad.addColorStop(0.75, `hsla(${beam.hue}, 90%, 55%, ${opacity * 0.6})`);
        grad.addColorStop(1, `hsla(${beam.hue}, 90%, 55%, 0)`);

        ctx.fillStyle = grad;
        ctx.fillRect(-beam.width / 2, 0, beam.width, beam.length);
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(draw);
    }

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafRef.current);
    };
  }, [beamCount]);

  return (
    <div style={{ background: '#0A0A0A', minHeight: '100vh', position: 'relative' }}>
      <canvas
        ref={canvasRef}
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      <div style={{ position: 'relative', zIndex: 10, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }} className="px-4 py-10">
        {children}
      </div>
    </div>
  );
}
