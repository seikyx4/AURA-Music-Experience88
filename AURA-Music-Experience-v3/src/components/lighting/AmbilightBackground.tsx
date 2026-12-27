import React from 'react';
import { AuraSettings, AudioBands, Palette } from '../../types';

interface AmbilightProps {
  palette: Palette;
  settings: AuraSettings;
  bands: AudioBands;
  isPlaying: boolean;
}

export const AmbilightBackground: React.FC<AmbilightProps> = ({
  palette,
  settings,
  bands,
  isPlaying,
}) => {
  if (!settings.ambilightEnabled) {
    return <div className="fixed inset-0 bg-[#050505] -z-10" />;
  }

  const getColors = (): [string, string, string] => {
    switch (settings.colorMode) {
      case 'fixed':
      case 'purple':
        return [settings.colorMode === 'purple' ? '#8B5CF6' : settings.customColor1, '#3B82F6', '#050505'];
      case 'red':
        return ['#EF4444', '#F97316', '#7F1D1D'];
      case 'blue':
        return ['#3B82F6', '#06B6D4', '#1E3A8A'];
      case 'green':
        return ['#10B981', '#06B6D4', '#064E3B'];
      case 'white':
      case 'mono':
        return ['#E4E4E7', '#71717A', '#27272A'];
      case 'duo':
        return [settings.customColor1, settings.customColor2, settings.customColor1];
      case 'rainbow':
        return ['#EC4899', '#8B5CF6', '#3B82F6'];
      case 'auto':
      default:
        return [palette.primary, palette.secondary, palette.accent];
    }
  };

  const [c1, c2, c3] = getColors();
  const energy = isPlaying
    ? 1 + (bands.bass * settings.bassReactivity * 0.22 + bands.overall * 0.14) * settings.sensitivity
    : 0.92;
  const opacity = isPlaying
    ? Math.min(1, settings.opacity * settings.intensity * (0.72 + bands.overall * 0.45))
    : settings.opacity * 0.35;

  const blurPx = settings.batterySaver ? Math.min(70, settings.blur) : settings.blur;

  return (
    <div
      className="fixed inset-0 overflow-hidden -z-10 pointer-events-none bg-[#050505]"
      style={{
        filter: `saturate(${settings.saturation}) brightness(${settings.brightness})`,
      }}
    >
      {/* Primary Ambient Orb */}
      <div
        className="absolute -top-32 -left-24 w-[58vw] h-[58vw] max-w-[900px] max-h-[900px] rounded-full transition-colors duration-[1400ms] ease-out animate-aura-float"
        style={{
          background: `radial-gradient(circle, ${c1} 0%, transparent 70%)`,
          filter: `blur(${blurPx}px)`,
          opacity,
          transform: `scale(${settings.size * energy})`,
          animationDuration: `${16 / Math.max(0.25, settings.speed)}s`,
        }}
      />

      {/* Secondary Ambient Orb */}
      <div
        className="absolute -bottom-32 -right-24 w-[56vw] h-[56vw] max-w-[880px] max-h-[880px] rounded-full transition-colors duration-[1400ms] ease-out animate-aura-float"
        style={{
          background: `radial-gradient(circle, ${c2} 0%, transparent 70%)`,
          filter: `blur(${blurPx}px)`,
          opacity: opacity * 0.9,
          transform: `scale(${settings.size * (0.96 + bands.mid * 0.22 * settings.sensitivity)})`,
          animationDuration: `${20 / Math.max(0.25, settings.speed)}s`,
          animationDelay: '-6s',
        }}
      />

      {/* Accent Center Glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[48vw] h-[48vw] max-w-[760px] max-h-[760px] rounded-full transition-colors duration-[1400ms] ease-out"
        style={{
          background: `radial-gradient(circle, ${c3} 0%, transparent 68%)`,
          filter: `blur(${blurPx * 1.15}px)`,
          opacity: opacity * 0.45 * (0.8 + bands.treble * settings.trebleReactivity * 0.4),
          transform: `translate(-50%, -50%) scale(${0.95 + bands.subBass * 0.35 * settings.sensitivity})`,
        }}
      />

      {/* Screen Edge Ambilight Rim */}
      {settings.edgeLighting && (
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            boxShadow: `inset 0 0 ${110 + bands.bass * 90}px -25px ${c1}, inset 0 0 ${80 + bands.mid * 60}px -30px ${c2}`,
            opacity: isPlaying ? Math.min(0.85, 0.3 + bands.bass * 0.55) : 0.14,
          }}
        />
      )}

      {/* Subtle Vignette for depth & readability */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(circle at center, rgba(5,5,5,0.22) 0%, rgba(5,5,5,0.82) 100%)',
        }}
      />
    </div>
  );
};
