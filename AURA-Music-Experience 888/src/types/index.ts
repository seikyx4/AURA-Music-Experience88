export type VisualizerMode =
  | 'aura'
  | 'spectrum'
  | 'waveform'
  | 'circular'
  | 'particles'
  | 'minimal'
  | 'orb'
  | 'ambilight';

export type RepeatMode = 'off' | 'all' | 'one';

export type AppView = 'home' | 'player' | 'about';

export type PlatformProvider = 'youtube' | 'spotify' | 'apple_music';

export type ColorMode =
  | 'auto'
  | 'fixed'
  | 'duo'
  | 'rainbow'
  | 'mono'
  | 'white'
  | 'red'
  | 'blue'
  | 'purple'
  | 'green';

export interface Palette {
  primary: string;
  secondary: string;
  accent: string;
}

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverUrl?: string;
  audioUrl?: string;
  isDemo?: boolean;
  demoStyle?: 'ambient' | 'lofi' | 'electronic' | 'piano' | 'cinematic' | 'synthwave';
  sourceType?: 'demo' | 'local' | 'youtube' | 'spotify' | 'apple_music';
  youtubeId?: string;
  externalUrl?: string;
  previewUrl?: string;
  palette?: Palette;
  lyrics?: LyricLine[];
  plainLyrics?: string;
  addedAt: number;
  favorite?: boolean;
}

export interface AudioBands {
  subBass: number;   // 20-60 Hz
  bass: number;      // 60-250 Hz
  mid: number;       // 250-2000 Hz
  treble: number;    // 2000-20000 Hz
  overall: number;
  beat: number;
}

export interface AuraSettings {
  // Lighting
  ambilightEnabled: boolean;
  intensity: number;       // 0.1 - 1.5
  brightness: number;      // 0.4 - 1.4
  saturation: number;      // 0.5 - 1.8
  speed: number;           // 0.2 - 2
  sensitivity: number;     // 0.3 - 2
  size: number;            // 0.6 - 1.6
  blur: number;            // 40 - 160
  opacity: number;         // 0.2 - 1
  edgeLighting: boolean;
  coverGlow: boolean;
  bassReactivity: number;  // 0 - 2
  trebleReactivity: number;// 0 - 2

  // Colors
  colorMode: ColorMode;
  customColor1: string;
  customColor2: string;

  // Interface
  coverSize: number;       // 200 - 420
  coverRadius: number;     // 8 - 999
  glassOpacity: number;    // 0.15 - 0.85
  autoHideControls: boolean;
  showTitle: boolean;
  showArtist: boolean;
  showProgress: boolean;
  showClock: boolean;
  showVisualizer: boolean;
  showFps: boolean;
  ambientMode: boolean;

  // Animations
  coverMotion: boolean;
  vinylSpin: boolean;
  particlesEnabled: boolean;
  pulseEnabled: boolean;

  // Performance
  quality: 'low' | 'medium' | 'high';
  batterySaver: boolean;
  fpsLimit: 30 | 60;

  // Visualizer & Preset
  visualizer: VisualizerMode;
  activePreset: string;
}

export const DEFAULT_SETTINGS: AuraSettings = {
  ambilightEnabled: true,
  intensity: 0.95,
  brightness: 1.0,
  saturation: 1.25,
  speed: 1.0,
  sensitivity: 1.15,
  size: 1.1,
  blur: 105,
  opacity: 0.7,
  edgeLighting: true,
  coverGlow: true,
  bassReactivity: 1.25,
  trebleReactivity: 0.9,

  colorMode: 'auto',
  customColor1: '#8B5CF6',
  customColor2: '#3B82F6',

  coverSize: 300,
  coverRadius: 24,
  glassOpacity: 0.45,
  autoHideControls: true,
  showTitle: true,
  showArtist: true,
  showProgress: true,
  showClock: false,
  showVisualizer: true,
  showFps: false,
  ambientMode: false,

  coverMotion: true,
  vinylSpin: false,
  particlesEnabled: true,
  pulseEnabled: true,

  quality: 'high',
  batterySaver: false,
  fpsLimit: 60,

  visualizer: 'aura',
  activePreset: 'apple',
};
