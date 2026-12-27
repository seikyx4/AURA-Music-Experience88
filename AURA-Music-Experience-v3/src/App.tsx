import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ChevronLeft,
  Heart,
  Info,
  Layers,
  ListMusic,
  Maximize2,
  Minimize2,
  MonitorSpeaker,
  Music,
  Music2,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import {
  AppView,
  AudioBands,
  AuraSettings,
  DEFAULT_SETTINGS,
  Palette,
  PlatformProvider,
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
import { PlatformConnectModal } from './components/player/PlatformConnectModal';
import { loadYouTubeIFrameAPI, YTPlayerInstance } from './utils/youtube';

const STORAGE_KEY = 'aura_settings_v2';
type ShowcaseMode = 'coverflow' | 'card' | 'album';

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState<AppView>('player');
  const [showcaseMode, setShowcaseMode] = useState<ShowcaseMode>('coverflow');
  const [searchQuery, setSearchQuery] = useState('');

  const [settings, setSettings] = useState<AuraSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_SETTINGS, showClock: true, ...JSON.parse(saved) } : { ...DEFAULT_SETTINGS, showClock: true };
    } catch {
      return { ...DEFAULT_SETTINGS, showClock: true };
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
  const [isDragging, setIsDragging] = useState(false);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', { hour: 'numeric', minute: '2-digit' })
  );
  const [captureActive, setCaptureActive] = useState(false);
  const [showPlatformModal, setShowPlatformModal] = useState(false);
  const [platformProvider, setPlatformProvider] = useState<PlatformProvider>('youtube');
  const [spotifyConnected, setSpotifyConnected] = useState(() => Boolean(localStorage.getItem('aura_spotify_cid')));
  const [appleMusicConnected, setAppleMusicConnected] = useState(() => Boolean(localStorage.getItem('aura_apple_token')));
  const [ytReady, setYtReady] = useState(false);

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
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const currentTrack = tracks[currentIndex] || null;
  const isYouTubeTrack = Boolean(currentTrack?.sourceType === 'youtube' && currentTrack?.youtubeId);
  const isEmbedPlatformTrack = Boolean(
    (currentTrack?.sourceType === 'spotify' || currentTrack?.sourceType === 'apple_music') && currentTrack?.externalUrl
  );

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [tracks, searchQuery]);

  // Persist settings & CSS vars
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    document.documentElement.style.setProperty('--aura-glass', String(settings.glassOpacity));
  }, [settings]);

  useEffect(() => {
    document.documentElement.style.setProperty('--aura-c1', palette.primary);
    document.documentElement.style.setProperty('--aura-c2', palette.secondary);
    document.documentElement.style.setProperty('--aura-c3', palette.accent);
  }, [palette]);

  // Live clock (matches the giant translucent clock in reference images 2 & 3)
  useEffect(() => {
    const tick = () => {
      setClock(new Date().toLocaleTimeString('pt-BR', { hour: 'numeric', minute: '2-digit' }));
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);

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

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = muted ? 0 : volume;
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    if (!currentTrack) return;
    setDuration(currentTrack.duration);
    if (currentTrack.coverUrl) {
      extractPaletteFromImage(currentTrack.coverUrl).then(setPalette);
    } else if (currentTrack.palette) {
      setPalette(currentTrack.palette);
    }
  }, [currentTrack]);

  // FFT Loop
  useEffect(() => {
    let rafId = 0;
    const data = new Uint8Array(256);
    let smoothSub = 0, smoothBass = 0, smoothMid = 0, smoothTreble = 0;

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const analyser = analyserRef.current;
      if (!analyser || (!isPlaying && !captureActive)) return;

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

      setBands({
        subBass: smoothSub,
        bass: smoothBass,
        mid: smoothMid,
        treble: smoothTreble,
        overall: (smoothSub + smoothBass + smoothMid + smoothTreble) / 4,
        beat: smoothBass > 0.55 ? 1 : 0,
      });
    };
    loop();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, captureActive]);

  // YouTube IFrame API lifecycle
  useEffect(() => {
    const videoId = currentTrack?.sourceType === 'youtube' ? currentTrack.youtubeId : null;
    if (!videoId || view !== 'player') {
      setYtReady(false);
      return;
    }
    let cancelled = false;
    loadYouTubeIFrameAPI().then(() => {
      if (cancelled || !ytHostRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current) {
        ytPlayerRef.current.loadVideoById(videoId);
        setYtReady(true);
        return;
      }
      ytHostRef.current.innerHTML = '';
      const container = document.createElement('div');
      ytHostRef.current.appendChild(container);
      ytPlayerRef.current = new window.YT.Player(container, {
        videoId,
        playerVars: { autoplay: 1, controls: 0, modestbranding: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: (ev) => {
            if (cancelled) return;
            setYtReady(true);
            ev.target.setVolume(muted ? 0 : Math.round(volume * 100));
            if (muted) ev.target.mute();
            else ev.target.unMute();
            ev.target.playVideo();
            setIsPlaying(true);
            const dur = ev.target.getDuration();
            if (dur > 0) setDuration(dur);
          },
          onStateChange: (ev) => {
            if (cancelled || !window.YT?.PlayerState) return;
            if (ev.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              const dur = ev.target.getDuration();
              if (dur > 0) setDuration(dur);
            } else if (ev.data === window.YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            } else if (ev.data === window.YT.PlayerState.ENDED) {
              handleNext();
            }
          },
        },
      });
    });
    return () => { cancelled = true; };
  }, [currentTrack?.id, currentTrack?.sourceType, currentTrack?.youtubeId, view]);

  useEffect(() => {
    const yt = ytPlayerRef.current;
    if (!yt || !ytReady) return;
    try {
      if (muted || volume === 0) yt.mute();
      else { yt.unMute(); yt.setVolume(Math.round(volume * 100)); }
    } catch {}
  }, [volume, muted, ytReady]);

  useEffect(() => {
    if (!isYouTubeTrack || !ytReady || !isPlaying) return;
    const id = window.setInterval(() => {
      const yt = ytPlayerRef.current;
      if (!yt) return;
      try {
        const cur = yt.getCurrentTime();
        const dur = yt.getDuration();
        if (Number.isFinite(cur)) setCurrentTime(cur);
        if (Number.isFinite(dur) && dur > 0) setDuration(dur);
      } catch {}
    }, 500);
    return () => clearInterval(id);
  }, [isYouTubeTrack, ytReady, isPlaying]);

  // Smooth fallback visualizer for third-party embeds when tab capture isn't active
  useEffect(() => {
    if ((!isYouTubeTrack && !isEmbedPlatformTrack) || !isPlaying || captureActive) return;
    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const t = performance.now() * 0.0022 * settings.speed;
      const bass = 0.28 + Math.max(0, Math.sin(t * 1.9)) * 0.34;
      const subBass = 0.24 + Math.max(0, Math.sin(t * 0.95)) * 0.3;
      const mid = 0.2 + Math.sin(t * 2.7) * 0.14;
      const treble = 0.16 + Math.cos(t * 4.1) * 0.12;
      setBands({ subBass, bass, mid, treble, overall: (subBass + bass + mid + treble) / 4, beat: bass > 0.52 ? 1 : 0 });
    };
    tick();
    return () => cancelAnimationFrame(rafId);
  }, [isYouTubeTrack, isEmbedPlatformTrack, isPlaying, captureActive, settings.speed]);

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

  const playTrackAt = useCallback(
    (index: number) => {
      const track = tracks[index];
      if (!track) return;
      ensureAudioEngine();
      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(track.duration);

      if (track.sourceType === 'youtube' && track.youtubeId) {
        synthRef.current?.stop();
        audioRef.current?.pause();
        setIsPlaying(true);
      } else if ((track.sourceType === 'spotify' || track.sourceType === 'apple_music') && track.previewUrl && audioRef.current) {
        synthRef.current?.stop();
        audioRef.current.src = track.previewUrl;
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      } else if (track.sourceType === 'spotify' || track.sourceType === 'apple_music') {
        synthRef.current?.stop();
        audioRef.current?.pause();
        setIsPlaying(true);
      } else if (track.isDemo) {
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
      if (currentTrack.sourceType === 'youtube') ytPlayerRef.current?.pauseVideo();
      setIsPlaying(false);
    } else {
      if (currentTrack.sourceType === 'youtube') {
        ytPlayerRef.current?.playVideo();
        setIsPlaying(true);
      } else if (currentTrack.isDemo) {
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
    if (currentTrack?.sourceType === 'youtube') {
      ytPlayerRef.current?.seekTo(val, true);
    } else if (audioRef.current && !currentTrack?.isDemo) {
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
        sourceType: 'local',
        isDemo: false,
        palette: { primary: '#8B5CF6', secondary: '#3B82F6', accent: '#EC4899' },
        addedAt: Date.now(),
      };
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
        t.id === currentTrack.id ? { ...t, lyrics: parsed.synced, plainLyrics: parsed.plain } : t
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
      src.connect(analyser);
      setCaptureActive(true);
      stream.getTracks()[0].onended = () => setCaptureActive(false);
    } catch {
      setCaptureActive(false);
    }
  };

  const [ytQuickUrl, setYtQuickUrl] = useState('');
  const [ytQuickError, setYtQuickError] = useState('');

  const handleQuickYouTubePlay = (e: React.FormEvent) => {
    e.preventDefault();
    setYtQuickError('');
    const trimmed = ytQuickUrl.trim();
    if (!trimmed) {
      openPlatform('youtube');
      return;
    }
    const match = trimmed.match(/(?:v=|\/embed\/|\/shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    const directId = /^[a-zA-Z0-9_-]{11}$/.test(trimmed) ? trimmed : null;
    const videoId = match ? match[1] : directId;
    if (!videoId) {
      setYtQuickError('Link do YouTube inválido');
      return;
    }
    const newTrack: Track = {
      id: `yt-${videoId}-${Date.now()}`,
      title: `YouTube • ${videoId}`,
      artist: 'YouTube',
      album: 'YouTube Sync',
      duration: 0,
      coverUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      sourceType: 'youtube',
      youtubeId: videoId,
      externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      palette: { primary: '#EF4444', secondary: '#8B5CF6', accent: '#EC4899' },
      addedAt: Date.now(),
    };
    const nextIndex = tracks.length;
    setTracks((prev) => [...prev, newTrack]);
    setYtQuickUrl('');
    setView('player');
    setTimeout(() => playTrackAt(nextIndex), 80);
  };

  const openPlatform = (provider: PlatformProvider) => {
    setPlatformProvider(provider);
    setShowPlatformModal(true);
  };

  const sourceLabel = (t?: Track | null) => {
    if (!t) return 'AURA Queue';
    if (t.sourceType === 'youtube') return 'YouTube';
    if (t.sourceType === 'spotify') return 'Spotify';
    if (t.sourceType === 'apple_music') return 'Apple Music';
    if (t.sourceType === 'local') return 'Local';
    return 'AURA Synth';
  };

  const renderArtwork = (t: Track, className = 'w-full h-full object-cover') => {
    if (t.coverUrl) {
      return <img src={t.coverUrl} alt={t.title} className={className} />;
    }
    return (
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, ${t.palette?.primary || '#8B5CF6'}, ${t.palette?.secondary || '#3B82F6'}, ${t.palette?.accent || '#EC4899'})`,
        }}
      >
        <Music className="w-1/3 h-1/3 text-white/75" />
      </div>
    );
  };

  const applyPreset = (id: string) => {
    const preset = VISUAL_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setSettings((prev) => ({ ...prev, ...preset.overrides, activePreset: id }));
  };

  // Build visible coverflow slice centered on currentIndex
  const coverflowItems = useMemo(() => {
    const maxOffset = 2;
    const result: { track: Track; index: number; offset: number }[] = [];
    for (let offset = -maxOffset; offset <= maxOffset; offset++) {
      const idx = (currentIndex + offset + tracks.length) % tracks.length;
      if (tracks[idx]) result.push({ track: tracks[idx], index: idx, offset });
    }
    return result;
  }, [tracks, currentIndex]);

  return (
    <div
      className="relative min-h-screen w-full text-white overflow-hidden select-none"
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

      {/* Giant translucent clock behind the player (reference images 2 & 3) */}
      {settings.showClock && view === 'player' && (
        <div className="fixed inset-0 z-[2] flex items-start justify-center pt-10 md:pt-6 pointer-events-none">
          <span
            className="aura-clock-bg text-[22vw] md:text-[210px] font-extralight text-white/[0.11] tracking-tight"
            style={{ textShadow: `0 0 80px ${palette.primary}33` }}
          >
            {clock}
          </span>
        </div>
      )}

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
                Player
              </button>
              <button onClick={() => setView('about')} className="hover:text-white transition">
                Sobre
              </button>
            </nav>
          </header>

          <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full aura-glass-subtle text-[11px] uppercase tracking-[0.28em] text-zinc-300 mb-8">
              <Sparkles className="w-3 h-3 text-violet-300" /> Desktop Aesthetic Player
            </div>
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-light tracking-tight max-w-4xl leading-[1.06] mb-6 aura-text-glow">
              Todas as suas plataformas. Uma só atmosfera.
            </h1>
            <p className="text-base md:text-lg text-zinc-400 max-w-xl leading-relaxed mb-10 font-light">
              Conecte YouTube, Apple Music e Spotify em um player translúcido com Coverflow, fila Continue Playing e Ambilight reativo.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setView('player')}
                className="px-7 py-3.5 rounded-full bg-white text-black font-medium text-sm hover:scale-[1.03] transition flex items-center gap-2 shadow-xl shadow-white/10"
              >
                <Play className="w-4 h-4 fill-black" /> Abrir Player
              </button>
              <button
                onClick={() => openPlatform('youtube')}
                className="px-5 py-3.5 rounded-full aura-glass-subtle border border-red-400/30 text-sm hover:bg-white/10 transition flex items-center gap-2"
              >
                <Youtube className="w-4 h-4 text-red-400" /> YouTube
              </button>
              <button
                onClick={() => openPlatform('apple_music')}
                className="px-5 py-3.5 rounded-full aura-glass-subtle border border-pink-400/30 text-sm hover:bg-white/10 transition flex items-center gap-2"
              >
                <Music2 className="w-4 h-4 text-pink-400" /> Apple Music
              </button>
              <button
                onClick={() => openPlatform('spotify')}
                className="px-5 py-3.5 rounded-full aura-glass-subtle border border-emerald-400/30 text-sm hover:bg-white/10 transition flex items-center gap-2"
              >
                <Radio className="w-4 h-4 text-emerald-400" /> Spotify
              </button>
            </div>
          </main>
        </div>
      )}

      {/* ABOUT VIEW */}
      {view === 'about' && (
        <div className="relative z-10 min-h-screen flex flex-col px-6 md:px-16 py-8 max-w-4xl mx-auto">
          <button
            onClick={() => setView('player')}
            className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-10 w-fit"
          >
            <ChevronLeft className="w-4 h-4" /> Voltar ao player
          </button>
          <AuraLogo size="lg" className="mb-4" />
          <p className="text-zinc-400 text-lg font-light mb-8">
            Player estético com Coverflow, Continue Playing, relógio translúcido e conexão com YouTube, Apple Music e Spotify.
          </p>
          <div className="aura-glass rounded-3xl p-6 space-y-3 text-sm text-zinc-300">
            <h2 className="text-white font-medium text-base">Como usar as plataformas</h2>
            <p className="text-zinc-400">
              Clique nos ícones <strong className="text-white">YouTube</strong>, <strong className="text-white">Apple Music</strong> ou <strong className="text-white">Spotify</strong> no topo para adicionar links ou configurar credenciais locais (Client ID / Developer Token). Para o Ambilight reagir ao áudio real de iframes externos, use o botão de captura de aba sem eco.
            </p>
          </div>
        </div>
      )}

      {/* PLAYER VIEW — Rebuilt to match the 3 reference images */}
      {view === 'player' && (
        <div className="relative z-10 min-h-screen flex flex-col justify-between px-4 md:px-7 py-4 md:py-5">
          {/* Minimal Top Bar */}
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setView('home')}
                aria-label="Ir para início"
                className="p-2 rounded-full aura-glass-subtle hover:bg-white/10 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <AuraLogo size="sm" />
            </div>

            {/* Layout Mode Switcher (Image 3 Coverflow / Image 1 Card / Image 2 Album) */}
            <div className="hidden sm:flex items-center gap-1 p-1 rounded-full aura-glass-subtle border border-white/10 text-[11px]">
              <button
                onClick={() => setShowcaseMode('coverflow')}
                className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 transition ${
                  showcaseMode === 'coverflow' ? 'bg-white text-black font-medium' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Coverflow
              </button>
              <button
                onClick={() => setShowcaseMode('card')}
                className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 transition ${
                  showcaseMode === 'card' ? 'bg-white text-black font-medium' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> Card
              </button>
              <button
                onClick={() => setShowcaseMode('album')}
                className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 transition ${
                  showcaseMode === 'album' ? 'bg-white text-black font-medium' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Square className="w-3.5 h-3.5" /> Album
              </button>
            </div>

            {/* Platform Connect + Utility Icons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => openPlatform('youtube')}
                title="Conectar YouTube"
                className="p-2 rounded-full aura-glass-subtle border border-red-400/25 hover:bg-red-500/20 text-red-400 transition"
              >
                <Youtube className="w-4 h-4" />
              </button>
              <button
                onClick={() => openPlatform('apple_music')}
                title="Conectar Apple Music"
                className="p-2 rounded-full aura-glass-subtle border border-pink-400/25 hover:bg-pink-500/20 text-pink-400 transition"
              >
                <Music2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => openPlatform('spotify')}
                title="Conectar Spotify"
                className="p-2 rounded-full aura-glass-subtle border border-emerald-400/25 hover:bg-emerald-500/20 text-emerald-400 transition"
              >
                <Radio className="w-4 h-4" />
              </button>
              <button
                onClick={startTabCapture}
                title="Capturar áudio da aba (FFT real)"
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
                title="Adicionar música local"
                className="hidden sm:flex p-2 rounded-full aura-glass-subtle hover:bg-white/10 text-zinc-300 transition"
              >
                <Upload className="w-4 h-4" />
              </button>
              <button
                onClick={toggleFullscreen}
                title="Tela cheia"
                className="hidden sm:flex p-2 rounded-full aura-glass-subtle hover:bg-white/10 text-zinc-300 transition"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setView('about')}
                title="Sobre"
                className="hidden md:flex p-2 rounded-full aura-glass-subtle hover:bg-white/10 text-zinc-300 transition"
              >
                <Info className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Main Workspace: Left Queue Rail + Center Showcase */}
          <main className="flex-1 grid grid-cols-1 lg:grid-cols-[248px_1fr] items-center gap-6 my-4">
            {/* LEFT RAIL: Continue Playing (exact vibe from all 3 reference images) */}
            <aside className="hidden lg:flex flex-col gap-2 max-h-[62vh] overflow-y-auto aura-no-scrollbar pr-1">
              <div className="px-2 pb-1">
                <p className="text-sm font-medium text-white flex items-center gap-1.5">
                  Continue Playing
                </p>
                <p className="text-[11px] text-zinc-400">
                  Up next on {sourceLabel(currentTrack)}
                </p>
              </div>
              {filteredTracks.map((t) => {
                const realIdx = tracks.findIndex((x) => x.id === t.id);
                const active = realIdx === currentIndex;
                return (
                  <button
                    key={t.id}
                    onClick={() => playTrackAt(realIdx)}
                    className={`flex items-center gap-2.5 p-2 rounded-2xl text-left transition ${
                      active ? 'aura-queue-active text-white' : 'hover:bg-white/10 text-zinc-200 border border-transparent'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-md">
                      {renderArtwork(t)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-medium truncate ${active ? 'text-amber-100' : 'text-white'}`}>
                        {t.title}
                      </p>
                      <p className="text-[10px] text-zinc-300/75 truncate">{t.artist}</p>
                    </div>
                  </button>
                );
              })}
            </aside>

            {/* CENTER SHOWCASE */}
            <section className="flex flex-col items-center justify-center w-full gap-5">
              {/* MODE 1: COVERFLOW (Image 3) */}
              {showcaseMode === 'coverflow' && currentTrack && (
                <div className="relative flex items-center justify-center w-full h-[270px] sm:h-[310px] md:h-[330px]">
                  {coverflowItems.map(({ track: t, index: idx, offset }) => {
                    const isCenter = offset === 0;
                    const abs = Math.abs(offset);
                    const tx = offset * (abs === 1 ? 155 : 265);
                    const scale = isCenter ? 1 : abs === 1 ? 0.78 : 0.62;
                    const opacity = isCenter ? 1 : abs === 1 ? 0.72 : 0.42;
                    const zIndex = 30 - abs * 10;

                    return (
                      <button
                        key={`${t.id}-${offset}`}
                        onClick={() => playTrackAt(idx)}
                        className="absolute transition-all duration-500 ease-out rounded-[26px] overflow-hidden text-left group"
                        style={{
                          width: isCenter ? '260px' : '220px',
                          height: isCenter ? '260px' : '220px',
                          transform: `translateX(${tx}px) scale(${scale})`,
                          opacity,
                          zIndex,
                          boxShadow: isCenter
                            ? `0 26px 70px -15px ${palette.primary}aa, 0 0 0 1px rgba(255,255,255,0.28)`
                            : '0 20px 50px -20px rgba(0,0,0,0.85)',
                        }}
                      >
                        {isCenter && isYouTubeTrack && t.youtubeId ? (
                          <div ref={ytHostRef} className="w-full h-full bg-black pointer-events-none" />
                        ) : isCenter && isEmbedPlatformTrack && t.externalUrl ? (
                          <iframe
                            src={t.externalUrl}
                            title={t.title}
                            className="w-full h-full border-0"
                            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                          />
                        ) : (
                          renderArtwork(t)
                        )}
                        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/35 to-transparent">
                          <p className="text-sm font-semibold text-white truncate">{t.title}</p>
                          <p className="text-[11px] text-zinc-300 truncate">{t.artist}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* MODE 2: GLASS ARTIST / TRACK CARD (Image 1) */}
              {showcaseMode === 'card' && currentTrack && (
                <div
                  className="aura-glass rounded-[34px] p-6 md:p-7 max-w-md w-full flex flex-col gap-5 border border-white/20"
                  style={{
                    background: `linear-gradient(155deg, ${palette.secondary}38, rgba(15,15,20,0.72), ${palette.primary}38)`,
                    boxShadow: `0 30px 90px -20px ${palette.primary}88`,
                  }}
                >
                  <div className="aspect-square w-full rounded-[24px] overflow-hidden shadow-2xl">
                    {isYouTubeTrack && currentTrack.youtubeId ? (
                      <div ref={ytHostRef} className="w-full h-full bg-black pointer-events-none" />
                    ) : isEmbedPlatformTrack && currentTrack.externalUrl ? (
                      <iframe
                        src={currentTrack.externalUrl}
                        title={currentTrack.title}
                        className="w-full h-full border-0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      />
                    ) : (
                      renderArtwork(currentTrack)
                    )}
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white truncate">
                      {currentTrack.title}
                    </h2>
                    <p className="text-xs text-zinc-200/80 leading-relaxed line-clamp-2">
                      {currentTrack.artist} • {currentTrack.album} • Conectado via {sourceLabel(currentTrack)}
                    </p>
                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        onClick={togglePlay}
                        className="px-5 py-2 rounded-full bg-white text-black text-xs font-semibold flex items-center gap-1.5 hover:scale-[1.03] transition"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5 fill-black" /> : <Play className="w-3.5 h-3.5 fill-black" />}
                        {isPlaying ? 'Pause' : 'Play'}
                      </button>
                      <button
                        onClick={() => setShuffle((s) => !s)}
                        className={`px-4 py-2 rounded-full text-xs font-medium border flex items-center gap-1.5 transition ${
                          shuffle
                            ? 'bg-violet-500/30 border-violet-300/50 text-white'
                            : 'bg-white/10 border-white/15 text-zinc-200 hover:bg-white/15'
                        }`}
                      >
                        <Shuffle className="w-3.5 h-3.5" /> Shuffle
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE 3: CLEAN FLOATING ALBUM CARD (Image 2) */}
              {showcaseMode === 'album' && currentTrack && (
                <div className="flex flex-col items-center gap-4">
                  <div
                    className="w-[260px] h-[260px] sm:w-[300px] sm:h-[300px] rounded-[28px] overflow-hidden shadow-2xl border border-white/25 relative"
                    style={{
                      transform:
                        settings.pulseEnabled && isPlaying
                          ? `scale(${1 + bands.bass * 0.035 * settings.sensitivity})`
                          : undefined,
                      boxShadow: `0 28px 80px -16px ${palette.primary}99`,
                    }}
                  >
                    {isYouTubeTrack && currentTrack.youtubeId ? (
                      <div ref={ytHostRef} className="w-full h-full bg-black pointer-events-none" />
                    ) : isEmbedPlatformTrack && currentTrack.externalUrl ? (
                      <iframe
                        src={currentTrack.externalUrl}
                        title={currentTrack.title}
                        className="w-full h-full border-0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      />
                    ) : (
                      renderArtwork(currentTrack)
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                      <p className="text-base font-semibold text-white truncate">{currentTrack.title}</p>
                      <p className="text-xs text-zinc-300 truncate">{currentTrack.album}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Floating Pill Search Bar + Quick YouTube Link Play */}
              <div className="w-full max-w-xl flex flex-col items-center gap-2">
                <div className="w-full max-w-md flex items-center gap-2 px-4 py-2.5 rounded-full aura-glass border border-white/15 shadow-xl">
                  <Search className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrar fila ou buscar..."
                    className="flex-1 bg-transparent text-xs md:text-sm text-white placeholder-zinc-400 focus:outline-none"
                  />
                  <button
                    onClick={() => openPlatform('youtube')}
                    className="text-[10px] px-2.5 py-1 rounded-full bg-red-500/20 border border-red-400/35 hover:bg-red-500/30 text-red-200 transition flex items-center gap-1"
                  >
                    <Youtube className="w-3 h-3" /> YouTube
                  </button>
                </div>

                <form
                  onSubmit={handleQuickYouTubePlay}
                  className="w-full max-w-md flex items-center gap-2 px-3.5 py-1.5 rounded-full aura-glass-subtle border border-red-400/20"
                >
                  <Youtube className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                  <input
                    type="text"
                    value={ytQuickUrl}
                    onChange={(e) => {
                      setYtQuickUrl(e.target.value);
                      setYtQuickError('');
                    }}
                    placeholder="Colar link do YouTube para tocar agora..."
                    className="flex-1 bg-transparent text-xs text-white placeholder-zinc-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="text-[11px] px-3 py-1 rounded-full bg-white text-black font-medium hover:bg-zinc-100 transition"
                  >
                    Tocar
                  </button>
                </form>
                {ytQuickError && <p className="text-[11px] text-red-400">{ytQuickError}</p>}
              </div>
            </section>
          </main>

          {/* Compact Bottom Transport Dock (matching all 3 reference images) */}
          <footer className="w-full max-w-2xl mx-auto">
            <div className="aura-glass rounded-full px-4 md:px-5 py-2.5 flex items-center justify-between gap-3 border border-white/15 shadow-2xl">
              {/* Transport */}
              <div className="flex items-center gap-1.5 md:gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${isPlaying ? 'bg-red-500 animate-pulse' : 'bg-zinc-500'}`}
                  title={isPlaying ? 'Tocando' : 'Pausado'}
                />
                <button onClick={handlePrev} aria-label="Anterior" className="p-1.5 text-zinc-200 hover:text-white transition">
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                  className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-black" /> : <Play className="w-4 h-4 fill-black ml-0.5" />}
                </button>
                <button onClick={handleNext} aria-label="Próxima" className="p-1.5 text-zinc-200 hover:text-white transition">
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
                  aria-label="Repetir"
                  className={`hidden sm:flex p-1.5 transition ${repeat !== 'off' ? 'text-amber-300' : 'text-zinc-400 hover:text-white'}`}
                >
                  {repeat === 'one' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Mini Track Info */}
              {currentTrack && (
                <div className="flex items-center gap-2.5 min-w-0 flex-1 max-w-[210px]">
                  <div className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 hidden sm:block">
                    {renderArtwork(currentTrack)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-white truncate">{currentTrack.title}</p>
                    <p className="text-[10px] text-zinc-400 truncate tabular-nums">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </p>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setMuted((m) => !m)}
                  aria-label="Mudo"
                  className="hidden md:flex p-1.5 text-zinc-300 hover:text-white transition"
                >
                  {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  onClick={() =>
                    currentTrack &&
                    setTracks((prev) =>
                      prev.map((t) => (t.id === currentTrack.id ? { ...t, favorite: !t.favorite } : t))
                    )
                  }
                  aria-label="Favorito"
                  className="p-1.5 text-zinc-300 hover:text-white transition"
                >
                  <Heart className={`w-4 h-4 ${currentTrack?.favorite ? 'fill-pink-500 text-pink-500' : ''}`} />
                </button>
                <button
                  onClick={() => setShowLyrics((s) => !s)}
                  aria-label="Letras"
                  className={`p-1.5 transition ${showLyrics ? 'text-white' : 'text-zinc-300 hover:text-white'}`}
                >
                  <AlignLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false);
                    setShowLibrary((s) => !s);
                  }}
                  aria-label="Biblioteca"
                  className={`p-1.5 transition ${showLibrary ? 'text-white' : 'text-zinc-300 hover:text-white'}`}
                >
                  <ListMusic className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setShowLibrary(false);
                    setShowSettings((s) => !s);
                  }}
                  aria-label="Configurações"
                  className={`p-1.5 transition ${showSettings ? 'text-white' : 'text-zinc-300 hover:text-white'}`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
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

      {showPlatformModal && (
        <PlatformConnectModal
          initialProvider={platformProvider}
          captureActive={captureActive}
          spotifyConnected={spotifyConnected}
          appleMusicConnected={appleMusicConnected}
          onConnectSpotify={(cid) => {
            localStorage.setItem('aura_spotify_cid', cid);
            setSpotifyConnected(Boolean(cid));
          }}
          onConnectAppleMusic={(token) => {
            localStorage.setItem('aura_apple_token', token);
            setAppleMusicConnected(Boolean(token));
          }}
          onStartTabCapture={startTabCapture}
          onClose={() => setShowPlatformModal(false)}
          onAddTrack={(track) => {
            const nextIndex = tracks.length;
            setTracks((prev) => [...prev, track]);
            setView('player');
            setTimeout(() => playTrackAt(nextIndex), 80);
          }}
        />
      )}

      {showSettings && (
        <SettingsPanel
          settings={settings}
          onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onApplyPreset={applyPreset}
          onReset={() => setSettings({ ...DEFAULT_SETTINGS, showClock: true })}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
