import React from 'react';

interface AuraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const AuraLogo: React.FC<AuraLogoProps> = ({ size = 'md', className = '' }) => {
  const sizes = {
    sm: 'text-sm tracking-[0.42em]',
    md: 'text-lg tracking-[0.48em]',
    lg: 'text-4xl md:text-5xl tracking-[0.55em]',
  };

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <span className="relative flex h-3 w-3">
        <span
          className="absolute inline-flex h-full w-full rounded-full opacity-75 blur-[3px]"
          style={{ background: 'linear-gradient(135deg, var(--aura-c1), var(--aura-c2))' }}
        />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-white/90" />
      </span>
      <span className={`font-light uppercase text-white ${sizes[size]}`}>
        AURA
      </span>
    </div>
  );
};
