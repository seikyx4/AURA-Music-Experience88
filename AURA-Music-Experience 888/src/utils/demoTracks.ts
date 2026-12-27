import { Track } from '../types';

export const DEMO_TRACKS: Track[] = [
  {
    id: 'demo-obsidian',
    title: 'Obsidian Horizon',
    artist: 'AURA Sound Lab',
    album: 'Atmospheres I',
    duration: 214,
    isDemo: true,
    demoStyle: 'ambient',
    palette: { primary: '#8B5CF6', secondary: '#3B82F6', accent: '#EC4899' },
    addedAt: Date.now() - 600000,
    lyrics: [
      { time: 0, text: 'Silêncio que se transforma em luz' },
      { time: 12, text: 'Cada frequência desenha o espaço ao redor' },
      { time: 26, text: 'Respire o grave, acompanhe o pulso suave' },
      { time: 42, text: 'A música não está apenas tocando' },
      { time: 58, text: 'Ela está transformando o ambiente' },
      { time: 76, text: 'Feel the sound. Live the atmosphere.' },
    ],
  },
  {
    id: 'demo-velvet-rain',
    title: 'Velvet Rain (Lo-Fi)',
    artist: 'Nocturne Keys',
    album: 'Late Hours',
    duration: 186,
    isDemo: true,
    demoStyle: 'lofi',
    palette: { primary: '#06B6D4', secondary: '#3B82F6', accent: '#10B981' },
    addedAt: Date.now() - 500000,
    lyrics: [
      { time: 0, text: 'Gotas suaves no vidro da janela' },
      { time: 18, text: 'Acordes quentes de piano elétrico' },
      { time: 36, text: 'A cidade desacelera em tons de azul' },
    ],
  },
  {
    id: 'demo-neon-pulse',
    title: 'Neon Pulse',
    artist: 'Kinetix',
    album: 'Midnight Drive',
    duration: 242,
    isDemo: true,
    demoStyle: 'synthwave',
    palette: { primary: '#EC4899', secondary: '#8B5CF6', accent: '#EF4444' },
    addedAt: Date.now() - 400000,
    lyrics: [
      { time: 0, text: 'Luzes refletem no asfalto escuro' },
      { time: 20, text: 'O baixo vibra na batida do horizonte' },
      { time: 40, text: 'Velocidade, cor e energia pura' },
    ],
  },
  {
    id: 'demo-glass-piano',
    title: 'Glass Reverie',
    artist: 'Soren Lin',
    album: 'Minimal Studies',
    duration: 198,
    isDemo: true,
    demoStyle: 'piano',
    palette: { primary: '#E4E4E7', secondary: '#6366F1', accent: '#A1A1AA' },
    addedAt: Date.now() - 300000,
    lyrics: [],
  },
  {
    id: 'demo-solar-drift',
    title: 'Solar Drift',
    artist: 'Helios Project',
    album: 'Deep Space',
    duration: 260,
    isDemo: true,
    demoStyle: 'cinematic',
    palette: { primary: '#F59E0B', secondary: '#EF4444', accent: '#8B5CF6' },
    addedAt: Date.now() - 200000,
    lyrics: [],
  },
];

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
