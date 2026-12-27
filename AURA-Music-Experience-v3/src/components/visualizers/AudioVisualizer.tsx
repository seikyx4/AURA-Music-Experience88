import React, { useEffect, useRef } from 'react';
import { AudioBands, AuraSettings, Palette } from '../../types';

interface AudioVisualizerProps {
  mode: AuraSettings['visualizer'];
  palette: Palette;
  bands: AudioBands;
  isPlaying: boolean;
  analyser: AnalyserNode | null;
  settings: AuraSettings;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  mode,
  palette,
  bands,
  isPlaying,
  analyser,
  settings,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; r: number; a: number }>>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode === 'minimal' || !settings.showVisualizer) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = settings.batterySaver ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = settings.quality === 'low' ? 28 : settings.quality === 'medium' ? 48 : 72;
    if (particlesRef.current.length === 0) {
      particlesRef.current = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.offsetWidth,
        y: Math.random() * canvas.offsetHeight,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -Math.random() * 0.5 - 0.15,
        r: Math.random() * 2.4 + 0.8,
        a: Math.random() * 0.5 + 0.2,
      }));
    }

    const freqData = new Uint8Array(analyser ? analyser.frequencyBinCount : 128);
    const timeData = new Uint8Array(analyser ? analyser.frequencyBinCount : 128);
    let rafId = 0;
    let t = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      ctx.clearRect(0, 0, w, h);

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
      } else {
        for (let i = 0; i < freqData.length; i++) {
          freqData[i] = isPlaying ? Math.max(0, Math.sin(t * 2 + i * 0.18) * 35 + 35) : 6;
          timeData[i] = 128 + (isPlaying ? Math.sin(t * 3 + i * 0.12) * 8 : 0);
        }
      }
      t += 0.016 * settings.speed;

      const c1 = palette.primary;
      const c2 = palette.secondary;
      const c3 = palette.accent;

      if (mode === 'spectrum') {
        const bars = 64;
        const barW = Math.max(2, (w * 0.72) / bars - 4);
        const startX = (w - bars * (barW + 4)) / 2;
        for (let i = 0; i < bars; i++) {
          const val = freqData[Math.floor((i / bars) * (freqData.length * 0.55))] / 255;
          const bh = Math.max(4, val * h * 0.38 * settings.sensitivity);
          const x = startX + i * (barW + 4);
          const y = h - bh - 24;
          const grad = ctx.createLinearGradient(x, y + bh, x, y);
          grad.addColorStop(0, `${c1}44`);
          grad.addColorStop(0.5, c1);
          grad.addColorStop(1, c2);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, 4);
          ctx.fill();
        }
      } else if (mode === 'waveform') {
        ctx.beginPath();
        const slice = w / (timeData.length - 1);
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const y = h / 2 + v * h * 0.28 * settings.sensitivity;
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.25, c1);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.75, c2);
        grad.addColorStop(1, 'transparent');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else if (mode === 'circular') {
        const cx = w / 2;
        const cy = h / 2 - 20;
        const baseR = Math.min(w, h) * 0.26;
        const bars = 96;
        for (let i = 0; i < bars; i++) {
          const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
          const val = freqData[Math.floor((i / bars) * (freqData.length * 0.5))] / 255;
          const len = 6 + val * 62 * settings.sensitivity;
          const x1 = cx + Math.cos(angle) * baseR;
          const y1 = cy + Math.sin(angle) * baseR;
          const x2 = cx + Math.cos(angle) * (baseR + len);
          const y2 = cy + Math.sin(angle) * (baseR + len);
          ctx.strokeStyle = i % 2 === 0 ? c1 : c2;
          ctx.globalAlpha = 0.35 + val * 0.65;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (mode === 'orb') {
        const cx = w / 2;
        const cy = h / 2 - 10;
        const r = Math.min(w, h) * 0.22 * (1 + bands.bass * 0.28 * settings.sensitivity);
        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.4);
        grad.addColorStop(0, `${c3}cc`);
        grad.addColorStop(0.45, `${c1}88`);
        grad.addColorStop(0.8, `${c2}22`);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (mode === 'particles' || mode === 'aura') {
        if (settings.particlesEnabled) {
          for (const p of particlesRef.current) {
            const boost = 1 + bands.bass * 2.5 * settings.sensitivity;
            p.x += p.vx * boost;
            p.y += p.vy * boost;
            if (p.y < -10) {
              p.y = h + 10;
              p.x = Math.random() * w;
            }
            if (p.x < -10) p.x = w + 10;
            if (p.x > w + 10) p.x = -10;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * (1 + bands.mid * 0.8), 0, Math.PI * 2);
            ctx.fillStyle = p.a > 0.45 ? c1 : c2;
            ctx.globalAlpha = p.a * (isPlaying ? 0.8 : 0.28);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
    };

    draw();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, palette, isPlaying, analyser, settings.showVisualizer, settings.speed, settings.sensitivity, settings.quality, settings.batterySaver, settings.particlesEnabled]);

  if (mode === 'minimal' || !settings.showVisualizer) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-85"
    />
  );
};
