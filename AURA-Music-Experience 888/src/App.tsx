import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  ChevronLeft,
  Heart,
  Info,
  ListMusic,
  Maximize2,
  Minimize2,
  MonitorSpeaker,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppView,
  AudioBands,
  AuraSettings,
  DEFAULT_SETTINGS,
  Palette,
  RepeatMode,
  Track,
} from './types';
import { DEMO_TRACKS, formatTime } from './utils/demoTracks';
import { VISUAL_PRESETS } from './utils/presets';
import { extractPaletteFromImage } from './utils/colorExtractor';
import { parseLRC } from './utils/lrcParser';
import { DemoSynthEngine } from './services/demoSynth';
import { AuraLogo } from './components/ui/AuraLogo';
import { SplashScreen } from './components/ui/SplashScreen';
import { AmbilightBackground } from './components/lighting/AmbilightBackground';
import { AudioVisualizer } from './components/visualizers/AudioVisualizer';
import { LyricsPanel } from './components/lyrics/LyricsPanel';
import { LibraryPanel } from './components/library/LibraryPanel';
import { SettingsPanel } from './components/settings/SettingsPanel';

const STORAGE_KEY = 'aura_settings_v1';

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState<AppView>('home');
  const [settings, setSettings] = useState<AuraSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [tracks, setTracks] = useState<Track[]>(DEMO_TRACKS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEMO_TRACKS[0].duration);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [palette, setPalette] = useState<Palette>(
    DEMO_TRACKS[0].palette || { primary: '#8B5CF6', secondary: '#3B82F6', accent: '#EC4899' }
  );

  const [showLyrics, setShowLyrics] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [clock, setClock] = useState('');
  const [captureActive, setCaptureActive] = useState(false);

  const [bands, setBands] = useState<AudioBands>({
    subBass: 0,
    bass: 0,
    mid: 0,
    treble: 0,
    overall: 0,
    beat: 0,
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const mediaSrcRef = useRef<MediaElementAudioSourceNode | null>(null);
  const synthRef = useRef<DemoSynthEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const currentTrack = tracks[currentIndex] || null;

  // Persist settings & CSS variables
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
    document.documentElement.style.setProperty('--aura-glass', String(settings.glassOpacity));
  }, [settings]);

  // Update CSS palette variables
  useEffect(() => {
    document.documentElement.style.setProperty('--aura-c1', palette.primary);
    document.documentElement.style.setProperty('--aura-c2', palette.secondary);
    document.documentElement.style.setProperty('--aura-c3', palette.accent);
  }, [palette]);

  // Clock
  useEffect(() => {
    if (!settings.showClock) return;
    const tick = () => {
      setClock(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [settings.showClock]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      synthRef.current?.stop();
    };
  }, []);

  const ensureAudioEngine = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.82;

      const gain = ctx.createGain();
      gain.gain.value = muted ? 0 : volume;

      gain.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      gainRef.current = gain;
      synthRef.current = new DemoSynthEngine(ctx, gain);

      if (audioRef.current && !mediaSrcRef.current) {
        mediaSrcRef.current = ctx.createMediaElementSource(audioRef.current);
        mediaSrcRef.current.connect(gain);
      }
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
  }, [muted, volume]);

  // Sync volume
  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = muted ? 0 : volume;
    }
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  // Extract palette when track changes
  useEffect(() => {
    if (!currentTrack) return;
    setDuration(currentTrack.duration);
    if (currentTrack.coverUrl) {
      extractPaletteFromImage(currentTrack.coverUrl).then(setPalette);
    } else if (currentTrack.palette) {
      setPalette(currentTrack.palette);
    }
  }, [currentTrack]);

  // Frequency analysis loop
  useEffect(() => {
    let rafId = 0;
    const data = new Uint8Array(256);
    let smoothSub = 0;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothTreble = 0;

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const analyser = analyserRef.current;
      if (!analyser || (!isPlaying && !captureActive)) {
        setBands((prev) =>
          prev.overall < 0.01
            ? prev
            : { subBass: 0, bass: 0, mid: 0, treble: 0, overall: 0, beat: 0 }
        );
        return;
      }

      analyser.getByteFrequencyData(data);
      const avg = (start: number, end: number) => {
        let sum = 0;
        const count = Math.max(1, end - start);
        for (let i = start; i < end && i < data.length; i++) sum += data[i];
        return sum / count / 255;
      };

      const sub = avg(0, 3);
      const bass = avg(3, 12);
      const mid = avg(12, 60);
      const treble = avg(60, 160);

      smoothSub += (sub - smoothSub) * 0.22;
      smoothBass += (bass - smoothBass) * 0.18;
      smoothMid += (mid - smoothMid) * 0.15;
      smoothTreble += (treble - smoothTreble) * 0.18;

      const overall = (smoothSub + smoothBass + smoothMid + smoothTreble) / 4;
      setBands({
        subBass: smoothSub,
        bass: smoothBass,
        mid: smoothMid,
        treble: smoothTreble,
        overall,
        beat: smoothBass > 0.55 ? 1 : 0,
      });
    };
    loop();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, captureActive]);

  // Demo timer progress
  useEffect(() => {
    if (!isPlaying || !currentTrack?.isDemo) return;
    const id = window.setInterval(() => {
      setCurrentTime((t) => {
        if (t + 0.5 >= currentTrack.duration) {
          handleNext();
          return 0;
        }
        return t + 0.5;
      });
    }, 500);
    return () => clearInterval(id);
  }, [isPlaying, currentTrack]);

  // Auto-hide controls
  const pokeControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (settings.autoHideControls && view === 'player' && isPlaying && !showLibrary && !showSettings && !showLyrics) {
      hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3800);
    }
  }, [settings.autoHideControls, view, isPlaying, showLibrary, showSettings, showLyrics]);

  useEffect(() => {
    window.addEventListener('mousemove', pokeControls);
    window.addEventListener('touchstart', pokeControls);
    return () => {
      window.removeEventListener('mousemove', pokeControls);
      window.removeEventListener('touchstart', pokeControls);
    };
  }, [pokeControls]);

  const playTrackAt = useCallback(
    (index: number) => {
      const track = tracks[index];
      if (!track) return;
      ensureAudioEngine();
      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(track.duration);

      if (track.isDemo) {
        audioRef.current?.pause();
        synthRef.current?.start(track.demoStyle || 'ambient');
        setIsPlaying(true);
      } else if (track.audioUrl && audioRef.current) {
        synthRef.current?.stop();
        audioRef.current.src = track.audioUrl;
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    },
    [tracks, ensureAudioEngine]
  );

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    ensureAudioEngine();
    if (isPlaying) {
      synthRef.current?.stop();
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      if (currentTrack.isDemo) {
        synthRef.current?.start(currentTrack.demoStyle || 'ambient');
        setIsPlaying(true);
      } else if (currentTrack.audioUrl && audioRef.current) {
        if (!audioRef.current.src) audioRef.current.src = currentTrack.audioUrl;
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }
  }, [currentTrack, isPlaying, ensureAudioEngine]);

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    if (repeat === 'one') {
      playTrackAt(currentIndex);
      return;
    }
    const nextIdx = shuffle
      ? Math.floor(Math.random() * tracks.length)
      : (currentIndex + 1) % tracks.length;
    playTrackAt(nextIdx);
  }, [tracks.length, repeat, shuffle, currentIndex, playTrackAt]);

  const handlePrev = useCallback(() => {
    if (currentTime > 3) {
      setCurrentTime(0);
      if (audioRef.current && !currentTrack?.isDemo) audioRef.current.currentTime = 0;
      return;
    }
    const prevIdx = (currentIndex - 1 + tracks.length) % tracks.length;
    playTrackAt(prevIdx);
  }, [currentTime, currentIndex, tracks.length, currentTrack, playTrackAt]);

  const handleSeek = (val: number) => {
    setCurrentTime(val);
    if (audioRef.current && !currentTrack?.isDemo) {
      audioRef.current.currentTime = val;
    }
  };

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const newTracks: Track[] = [];
    Array.from(fileList).forEach((file) => {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name)) return;
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.push(url);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const parts = cleanName.split(' - ');
      const t: Track = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: parts.length > 1 ? parts[1].trim() : cleanName,
        artist: parts.length > 1 ? parts[0].trim() : 'Arquivo local',
        album: 'Biblioteca Local',
        duration: 0,
        audioUrl: url,
        isDemo: false,
        palette: { primary: '#8B5CF6', secondary: '#3B82F6', accent: '#EC4899' },
        addedAt: Date.now(),
      };
      // Read duration
      const probe = new Audio(url);
      probe.onloadedmetadata = () => {
        t.duration = probe.duration;
        setTracks((prev) => prev.map((item) => (item.id === t.id ? { ...item, duration: probe.duration } : item)));
      };
      newTracks.push(t);
    });

    if (newTracks.length > 0) {
      const startIndex = tracks.length;
      setTracks((prev) => [...prev, ...newTracks]);
      setView('player');
      setTimeout(() => playTrackAt(startIndex), 80);
    }
  };

  const handleImportLrc = async (file: File) => {
    if (!currentTrack) return;
    const text = await file.text();
    const parsed = parseLRC(text);
    setTracks((prev) =>
      prev.map((t) =>
        t.id === currentTrack.id
          ? { ...t, lyrics: parsed.synced, plainLyrics: parsed.plain }
          : t
      )
    );
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const startTabCapture = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      alert('Seu navegador não suporta captura de áudio de aba.');
      return;
    }
    try {
      ensureAudioEngine();
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const ctx = audioCtxRef.current!;
      const analyser = analyserRef.current!;
      const src = ctx.createMediaStreamSource(stream);
      // Connect only to analyser (not destination) to avoid echo
      src.connect(analyser);
      setCaptureActive(true);
      stream.getTracks()[0].onended = () => setCaptureActive(false);
    } catch {
      setCaptureActive(false);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        handleSeek(Math.min(duration, currentTime + 5));
      } else if (e.code === 'ArrowLeft') {
        handleSeek(Math.max(0, currentTime - 5));
      } else if (e.code === 'ArrowUp') {
        setVolume((v) => Math.min(1, v + 0.05));
      } else if (e.code === 'ArrowDown') {
        setVolume((v) => Math.max(0, v - 0.05));
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'l') {
        setShowLyrics((s) => !s);
      } else if (e.key.toLowerCase() === 'v') {
        const order: AuraSettings['visualizer'][] = ['aura', 'spectrum', 'waveform', 'circular', 'particles', 'minimal', 'orb', 'ambilight'];
        const next = order[(order.indexOf(settings.visualizer) + 1) % order.length];
        setSettings((prev) => ({ ...prev, visualizer: next }));
      } else if (e.key === 'Escape') {
        setShowLyrics(false);
        setShowLibrary(false);
        setShowSettings(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, duration, currentTime, settings.visualizer]);

  const applyPreset = (id: string) => {
    const preset = VISUAL_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setSettings((prev) => ({ ...prev, ...preset.overrides, activePreset: id }));
  };

  return (
    <div
      className="relative min-h-screen w-full text-white overflow-x-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFilesAdded(e.dataTransfer.files);
      }}
    >
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime((e.target as HTMLAudioElement).currentTime)}
        onEnded={handleNext}
      />

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac"
        className="hidden"
        onChange={(e) => handleFilesAdded(e.target.files)}
      />

      <AmbilightBackground palette={palette} settings={settings} bands={bands} isPlaying={isPlaying || captureActive} />
      <AudioVisualizer
        mode={settings.visualizer}
        palette={palette}
        bands={bands}
        isPlaying={isPlaying || captureActive}
        analyser={analyserRef.current}
        settings={settings}
      />

      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xl border-2 border-dashed border-violet-400/70 m-4 rounded-3xl">
          <div className="text-center space-y-2">
            <Upload className="w-10 h-10 mx-auto text-violet-300" />
            <p className="text-xl font-medium">Solte suas músicas aqui</p>
            <p className="text-sm text-zinc-400">MP3, WAV, OGG, M4A, FLAC</p>
          </div>
        </div>
      )}

      {/* HOME VIEW */}
      {view === 'home' && (
        <div className="relative z-10 min-h-screen flex flex-col">
          <header className="flex items-center justify-between px-6 md:px-12 py-6">
            <AuraLogo size="md" />
            <nav className="flex items-center gap-6 text-xs uppercase tracking-[0.22em] text-zinc-400">
              <button onClick={() => setView('player')} className="hover:text-white transition">
                Experiência
              </button>
              <button onClick={() => setView('about')} className="hover:text-white transition">
                Sobre
              </button>
            </nav>
          </header>

          <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full aura-glass-subtle text-[11px] uppercase tracking-[0.28em] text-zinc-300 mb-8">
              <Sparkles className="w-3 h-3 text-violet-300" /> Experiência Musical Imersiva
            </div>

            <h1 className="text-4xl sm:text-6xl md:text-7xl font-light tracking-tight max-w-4xl leading-[1.06] mb-6 aura-text-glow">
              Sua música. Sua atmosfera.
            </h1>

            <p className="text-base md:text-lg text-zinc-400 max-w-xl leading-relaxed mb-10 font-light">
              Cores, movimentos e luzes que acompanham cada batida. Transforme sua música em uma experiência visual.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
              <button
                onClick={() => {
                  setView('player');
                  if (!isPlaying) playTrackAt(0);
                }}
                className="px-8 py-3.5 rounded-full bg-white text-black font-medium text-sm hover:scale-[1.03] active:scale-[0.98] transition flex items-center gap-2 shadow-xl shadow-white/10"
              >
                <Play className="w-4 h-4 fill-black" /> Iniciar experiência
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-7 py-3.5 rounded-full aura-glass-subtle text-white font-normal text-sm hover:bg-white/10 transition flex items-center gap-2"
              >
                <Upload className="w-4 h-4" /> Adicionar música
              </button>
            </div>

            {/* Subtle steps */}
            <div className="grid grid-cols-3 gap-6 md:gap-12 max-w-xl text-left border-t border-white/10 pt-8 text-xs">
              {[
                ['01', 'Escolha uma música', 'Local ou demonstração'],
                ['02', 'Escolha seu ambiente', '10 presets visuais'],
                ['03', 'Sinta o som', 'Luzes e áudio real'],
              ].map(([num, title, sub]) => (
                <div key={num}>
                  <span className="text-zinc-500 tabular-nums">{num}</span>
                  <p className="text-zinc-200 font-medium mt-1">{title}</p>
                  <p className="text-zinc-500 mt-0.5">{sub}</p>
                </div>
              ))}
            </div>
          </main>
        </div>
      )}

      {/* ABOUT VIEW */}
      {view === 'about' && (
        <div className="relative z-10 min-h-screen flex flex-col px-6 md:px-16 py-8 max-w-4xl mx-auto">
          <button
            onClick={() => setView('home')}
            className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-10 w-fit"
          >
            <ChevronLeft className="w-4 h-4" /> Voltar
          </button>
          <AuraLogo size="lg" className="mb-4" />
          <p className="text-zinc-400 text-lg font-light mb-10">
            Feel the sound. Live the atmosphere.
          </p>
          <div className="space-y-6 text-zinc-300 leading-relaxed text-sm md:text-base">
            <div className="aura-glass rounded-3xl p-6 space-y-2">
              <h2 className="text-white font-medium text-lg">Privacidade em primeiro lugar</h2>
              <p className="text-zinc-400">
                Todos os arquivos de áudio e letras são processados localmente no seu navegador usando a Web Audio API. Nenhum arquivo é enviado para servidores externos.
              </p>
            </div>
            <div className="aura-glass rounded-3xl p-6 space-y-2">
              <h2 className="text-white font-medium text-lg">Atalhos de teclado</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-zinc-400 pt-2">
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">Espaço</kbd> Play / Pause</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">← / →</kbd> ±5 segundos</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">↑ / ↓</kbd> Volume</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">M</kbd> Mudo</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">F</kbd> Tela cheia</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">L</kbd> Letras</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">V</kbd> Visualizador</span>
                <span><kbd className="px-2 py-0.5 rounded bg-white/10 text-white">Esc</kbd> Fechar painel</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PLAYER VIEW */}
      {view === 'player' && (
        <div className="relative z-10 min-h-screen flex flex-col justify-between p-5 md:p-8">
          {/* Top bar */}
          <header
            className={`flex items-center justify-between transition-opacity duration-500 ${
              controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div className="flex items-center gap-4">
              <button
                onClick={() => setView('home')}
                aria-label="Voltar para início"
                className="p-2 rounded-full aura-glass-subtle hover:bg-white/10 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <AuraLogo size="sm" />
            </div>

            <div className="flex items-center gap-2">
              {settings.showClock && (
                <span className="text-xs text-zinc-400 tabular-nums mr-2">{clock}</span>
              )}
              <button
                onClick={startTabCapture}
                title="Capturar áudio de uma aba"
                className={`p-2 rounded-full transition border ${
                  captureActive
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'aura-glass-subtle border-white/10 hover:bg-white/10 text-zinc-300'
                }`}
              >
                <MonitorSpeaker className="w-4 h-4" />
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                title="Adicionar músicas"
                className="p-2 rounded-full aura-glass-subtle hover:bg-white/10 text-zinc-300 transition"
              >
                <Upload className="w-4 h-4" />
              </button>
              <button
                onClick={toggleFullscreen}
                title="Tela cheia"
                className="p-2 rounded-full aura-glass-subtle hover:bg-white/10 text-zinc-300 transition"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setView('about')}
                title="Informações"
                className="p-2 rounded-full aura-glass-subtle hover:bg-white/10 text-zinc-300 transition"
              >
                <Info className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Center composition */}
          <main className="flex-1 flex flex-col items-center justify-center py-6">
            {!settings.ambientMode && currentTrack && (
              <div className="flex flex-col items-center text-center space-y-6">
                <div
                  className={`relative overflow-hidden shadow-2xl transition-transform duration-300 ${
                    settings.vinylSpin && isPlaying ? 'animate-spin-slow' : ''
                  }`}
                  style={{
                    width: `${settings.coverSize}px`,
                    height: `${settings.coverSize}px`,
                    maxWidth: '78vw',
                    maxHeight: '78vw',
                    borderRadius: `${settings.coverRadius}px`,
                    transform:
                      settings.pulseEnabled && isPlaying && !settings.vinylSpin
                        ? `scale(${1 + bands.bass * 0.045 * settings.sensitivity})`
                        : undefined,
                    boxShadow: settings.coverGlow
                      ? `0 30px 90px -15px ${palette.primary}88, 0 0 60px -20px ${palette.secondary}66`
                      : '0 25px 60px -15px rgba(0,0,0,0.8)',
                    background: currentTrack.coverUrl
                      ? undefined
                      : `linear-gradient(135deg, ${palette.primary}, ${palette.secondary}, ${palette.accent})`,
                  }}
                >
                  {currentTrack.coverUrl ? (
                    <img
                      src={currentTrack.coverUrl}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-black/15">
                      <Music className="w-20 h-20 text-white/75" />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 max-w-md px-4">
                  {settings.showTitle && (
                    <h2 className="text-2xl md:text-3xl font-medium tracking-tight text-white truncate">
                      {currentTrack.title}
                    </h2>
                  )}
                  {settings.showArtist && (
                    <p className="text-sm md:text-base text-zinc-400 font-light truncate">
                      {currentTrack.artist}
                      {currentTrack.isDemo && (
                        <span className="ml-2 text-[10px] uppercase tracking-[0.2em] px-2 py-0.5 rounded-full bg-white/10 text-zinc-300">
                          Demo
                        </span>
                      )}
                    </p>
                  )}
                </div>
              </div>
            )}
          </main>

          {/* Bottom Glass Player */}
          <footer
            className={`w-full max-w-3xl mx-auto transition-all duration-500 ${
              controlsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
          >
            <div className="aura-glass rounded-[28px] px-5 md:px-7 py-4 space-y-3">
              {/* Progress */}
              {settings.showProgress && (
                <div className="flex items-center gap-3 text-[11px] text-zinc-400 tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.5}
                    value={currentTime}
                    onChange={(e) => handleSeek(parseFloat(e.target.value))}
                    className="flex-1 aura-slider"
                  />
                  <span>{formatTime(duration)}</span>
                </div>
              )}

              {/* Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="hidden sm:flex items-center gap-2 w-28">
                  <button
                    onClick={() => setMuted((m) => !m)}
                    aria-label="Mudo"
                    className="p-1.5 text-zinc-300 hover:text-white transition"
                  >
                    {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      setMuted(false);
                      setVolume(parseFloat(e.target.value));
                    }}
                    className="w-20 aura-slider"
                  />
                </div>

                <div className="flex items-center gap-3 md:gap-4 mx-auto">
                  <button
                    onClick={() => setShuffle((s) => !s)}
                    aria-label="Aleatório"
                    className={`p-2 rounded-full transition ${
                      shuffle ? 'text-violet-400' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handlePrev}
                    aria-label="Anterior"
                    className="p-2 text-zinc-200 hover:text-white hover:scale-105 transition"
                  >
                    <SkipBack className="w-5 h-5" />
                  </button>
                  <button
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                    className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition shadow-lg shadow-white/15"
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-black" /> : <Play className="w-5 h-5 fill-black ml-0.5" />}
                  </button>
                  <button
                    onClick={handleNext}
                    aria-label="Próxima"
                    className="p-2 text-zinc-200 hover:text-white hover:scale-105 transition"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
                    aria-label="Repetir"
                    className={`p-2 rounded-full transition ${
                      repeat !== 'off' ? 'text-violet-400' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center gap-1 justify-end w-28">
                  <button
                    onClick={() =>
                      currentTrack &&
                      setTracks((prev) =>
                        prev.map((t) => (t.id === currentTrack.id ? { ...t, favorite: !t.favorite } : t))
                      )
                    }
                    aria-label="Favorito"
                    className="p-2 text-zinc-400 hover:text-white transition"
                  >
                    <Heart className={`w-4 h-4 ${currentTrack?.favorite ? 'fill-pink-500 text-pink-500' : ''}`} />
                  </button>
                  <button
                    onClick={() => setShowLyrics((s) => !s)}
                    aria-label="Letras"
                    className={`p-2 transition ${showLyrics ? 'text-white' : 'text-zinc-400 hover:text-white'}`}
                  >
                    <AlignLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setShowSettings(false);
                      setShowLibrary((s) => !s);
                    }}
                    aria-label="Biblioteca"
                    className={`p-2 transition ${showLibrary ? 'text-white' : 'text-zinc-400 hover:text-white'}`}
                  >
                    <ListMusic className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setShowLibrary(false);
                      setShowSettings((s) => !s);
                    }}
                    aria-label="Personalização"
                    className={`p-2 transition ${showSettings ? 'text-white' : 'text-zinc-400 hover:text-white'}`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </footer>
        </div>
      )}

      {showLyrics && (
        <LyricsPanel
          track={currentTrack}
          currentTime={currentTime}
          onSeek={handleSeek}
          onImportLrc={handleImportLrc}
          onClose={() => setShowLyrics(false)}
        />
      )}

      {showLibrary && (
        <LibraryPanel
          tracks={tracks}
          currentTrackId={currentTrack?.id}
          onSelectTrack={(t) => {
            const idx = tracks.findIndex((x) => x.id === t.id);
            if (idx >= 0) playTrackAt(idx);
          }}
          onRemoveTrack={(id) => setTracks((prev) => prev.filter((t) => t.id !== id))}
          onToggleFavorite={(id) =>
            setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, favorite: !t.favorite } : t)))
          }
          onAddFiles={() => fileInputRef.current?.click()}
          onClose={() => setShowLibrary(false)}
        />
      )}

      {showSettings && (
        <SettingsPanel
          settings={settings}
          onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onApplyPreset={applyPreset}
          onReset={() => setSettings(DEFAULT_SETTINGS)}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
