import React, { useEffect, useState } from 'react';
import { AuraLogo } from './AuraLogo';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setFading(true), 1250);
    const t2 = setTimeout(() => onDone(), 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050505] transition-opacity duration-700 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        className="absolute w-72 h-72 rounded-full blur-[110px] opacity-40 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #8B5CF6, #3B82F6, transparent)' }}
      />
      <div className="relative flex flex-col items-center gap-6">
        <AuraLogo size="lg" className="aura-text-glow" />
        <div className="flex items-center gap-1.5 h-6">
          {[0.3, 0.7, 1, 0.6, 0.85, 0.4, 0.25].map((h, i) => (
            <span
              key={i}
              className="w-[2px] rounded-full bg-white/75 animate-wave-bar"
              style={{
                height: `${h * 22}px`,
                animationDelay: `${i * 0.12}s`,
              }}
            />
          ))}
        </div>
        <p className="text-[11px] uppercase tracking-[0.35em] text-zinc-500">
          Feel the sound. Live the atmosphere.
        </p>
      </div>
    </div>
  );
};
