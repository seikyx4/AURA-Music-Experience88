import React, { useState } from 'react';
import { Disc3, ExternalLink, Link2, MonitorSpeaker, Music2, Radio, Sparkles, X, Youtube } from 'lucide-react';
import { PlatformProvider, Track } from '../../types';
import { extractYouTubeId, getYouTubeThumbnail } from '../../utils/youtube';

interface PlatformConnectModalProps {
  initialProvider?: PlatformProvider;
  captureActive: boolean;
  spotifyConnected: boolean;
  appleMusicConnected: boolean;
  onConnectSpotify: (clientId: string) => void;
  onConnectAppleMusic: (developerToken: string) => void;
  onAddTrack: (track: Track) => void;
  onStartTabCapture: () => void;
  onClose: () => void;
}

function parseSpotifyUrl(raw: string): { id: string; kind: string; embedUrl: string } | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([a-zA-Z0-9]+)/);
  if (!match) return null;
  const kind = match[1];
  const id = match[2];
  return {
    id,
    kind,
    embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`,
  };
}

function parseAppleMusicUrl(raw: string): { embedUrl: string; label: string } | null {
  const trimmed = raw.trim();
  if (!/music\.apple\.com/i.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    const embedHost = url.hostname.replace('music.apple.com', 'embed.music.apple.com');
    url.hostname = embedHost;
    return {
      embedUrl: url.toString(),
      label: url.pathname.split('/').filter(Boolean).slice(-2).join(' • ') || 'Apple Music',
    };
  } catch {
    return null;
  }
}

export const PlatformConnectModal: React.FC<PlatformConnectModalProps> = ({
  initialProvider = 'youtube',
  captureActive,
  spotifyConnected,
  appleMusicConnected,
  onConnectSpotify,
  onConnectAppleMusic,
  onAddTrack,
  onStartTabCapture,
  onClose,
}) => {
  const [provider, setProvider] = useState<PlatformProvider>(initialProvider);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [artistInput, setArtistInput] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [spotifyClientId, setSpotifyClientId] = useState(() => localStorage.getItem('aura_spotify_cid') || '');
  const [appleToken, setAppleToken] = useState(() => localStorage.getItem('aura_apple_token') || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (provider === 'youtube') {
      const videoId = extractYouTubeId(urlInput);
      if (!videoId) {
        setError('Cole um link válido do YouTube (watch, youtu.be, shorts) ou o ID.');
        return;
      }
      onAddTrack({
        id: `yt-${videoId}-${Date.now()}`,
        title: titleInput.trim() || `YouTube • ${videoId}`,
        artist: artistInput.trim() || 'YouTube Sync',
        album: 'YouTube',
        duration: 0,
        coverUrl: getYouTubeThumbnail(videoId),
        sourceType: 'youtube',
        youtubeId: videoId,
        externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
        palette: { primary: '#EF4444', secondary: '#8B5CF6', accent: '#EC4899' },
        addedAt: Date.now(),
      });
      onClose();
      return;
    }

    if (provider === 'spotify') {
      const parsed = parseSpotifyUrl(urlInput);
      if (!parsed) {
        setError('Cole um link válido do Spotify (track, album ou playlist).');
        return;
      }
      onAddTrack({
        id: `sp-${parsed.id}-${Date.now()}`,
        title: titleInput.trim() || `Spotify ${parsed.kind}`,
        artist: artistInput.trim() || 'Spotify Connect',
        album: 'Spotify',
        duration: previewUrl.trim() ? 30 : 0,
        sourceType: 'spotify',
        externalUrl: parsed.embedUrl,
        previewUrl: previewUrl.trim() || undefined,
        palette: { primary: '#10B981', secondary: '#3B82F6', accent: '#8B5CF6' },
        addedAt: Date.now(),
      });
      onClose();
      return;
    }

    const parsedApple = parseAppleMusicUrl(urlInput);
    if (!parsedApple) {
      setError('Cole um link válido do Apple Music (music.apple.com/...).');
      return;
    }
    onAddTrack({
      id: `am-${Date.now()}`,
      title: titleInput.trim() || parsedApple.label,
      artist: artistInput.trim() || 'Apple Music',
      album: 'Apple Music',
      duration: previewUrl.trim() ? 30 : 0,
      sourceType: 'apple_music',
      externalUrl: parsedApple.embedUrl,
      previewUrl: previewUrl.trim() || undefined,
      palette: { primary: '#EC4899', secondary: '#8B5CF6', accent: '#3B82F6' },
      addedAt: Date.now(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-2xl p-4">
      <div className="w-full max-w-xl aura-glass rounded-3xl p-6 md:p-7 space-y-5 border border-white/15 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-medium text-white">Conectar & Sincronizar Plataformas</h3>
            <p className="text-xs text-zinc-400">YouTube, Apple Music e Spotify na mesma atmosfera</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar modal de plataformas"
            className="p-2 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider Selector */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setProvider('youtube');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 px-3 rounded-2xl text-xs border flex items-center justify-center gap-2 transition ${
              provider === 'youtube'
                ? 'bg-red-500/15 border-red-400/50 text-white'
                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            <Youtube className="w-4 h-4 text-red-400" /> YouTube
          </button>
          <button
            type="button"
            onClick={() => {
              setProvider('apple_music');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 px-3 rounded-2xl text-xs border flex items-center justify-center gap-2 transition ${
              provider === 'apple_music'
                ? 'bg-pink-500/15 border-pink-400/50 text-white'
                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            <Music2 className="w-4 h-4 text-pink-400" /> Apple Music
          </button>
          <button
            type="button"
            onClick={() => {
              setProvider('spotify');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 px-3 rounded-2xl text-xs border flex items-center justify-center gap-2 transition ${
              provider === 'spotify'
                ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            <Radio className="w-4 h-4 text-emerald-400" /> Spotify
          </button>
        </div>

        {/* Account / SDK connection status */}
        {provider === 'spotify' && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-zinc-200">Spotify Web Playback / PKCE</span>
              <span className={`px-2 py-0.5 rounded-full ${spotifyConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-400'}`}>
                {spotifyConnected ? 'Conectado' : 'Embed pronto'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={spotifyClientId}
                onChange={(e) => setSpotifyClientId(e.target.value)}
                placeholder="Client ID (opcional para PKCE)"
                className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500"
              />
              <button
                type="button"
                onClick={() => {
                  onConnectSpotify(spotifyClientId.trim());
                  setNotice(
                    spotifyClientId.trim()
                      ? 'Client ID salvo localmente. O embed do Spotify já funciona abaixo; para SDK completo, configure Redirect URI no dashboard.'
                      : 'Modo Embed ativo: cole qualquer link de faixa, álbum ou playlist do Spotify.'
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 transition"
              >
                Conectar
              </button>
            </div>
          </div>
        )}

        {provider === 'apple_music' && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-zinc-200">Apple MusicKit JS</span>
              <span className={`px-2 py-0.5 rounded-full ${appleMusicConnected ? 'bg-pink-500/20 text-pink-300' : 'bg-white/10 text-zinc-400'}`}>
                {appleMusicConnected ? 'Conectado' : 'Embed pronto'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={appleToken}
                onChange={(e) => setAppleToken(e.target.value)}
                placeholder="Developer Token (opcional para MusicKit)"
                className="flex-1 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500"
              />
              <button
                type="button"
                onClick={() => {
                  onConnectAppleMusic(appleToken.trim());
                  setNotice(
                    appleToken.trim()
                      ? 'Token salvo localmente. Você também pode reproduzir links do Apple Music via embed abaixo.'
                      : 'Modo Embed ativo: cole qualquer link de music.apple.com.'
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-pink-500/20 border border-pink-400/40 text-pink-200 hover:bg-pink-500/30 transition"
              >
                Conectar
              </button>
            </div>
          </div>
        )}

        {notice && <p className="text-xs text-zinc-300 bg-white/5 border border-white/10 rounded-xl px-3 py-2">{notice}</p>}

        {/* Add link form */}
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-zinc-400" />
              {provider === 'youtube'
                ? 'Link ou ID do YouTube'
                : provider === 'spotify'
                ? 'Link do Spotify (track / album / playlist)'
                : 'Link do Apple Music (music.apple.com)'}
            </label>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setError('');
              }}
              placeholder={
                provider === 'youtube'
                  ? 'https://www.youtube.com/watch?v=...'
                  : provider === 'spotify'
                  ? 'https://open.spotify.com/track/...'
                  : 'https://music.apple.com/br/album/...'
              }
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Título (opcional)"
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-zinc-500"
            />
            <input
              type="text"
              value={artistInput}
              onChange={(e) => setArtistInput(e.target.value)}
              placeholder="Artista (opcional)"
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-zinc-500"
            />
          </div>

          {provider !== 'youtube' && (
            <input
              type="url"
              value={previewUrl}
              onChange={(e) => setPreviewUrl(e.target.value)}
              placeholder="URL de áudio/preview opcional (para FFT direto no AnalyserNode)"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500"
            />
          )}

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-white text-black font-medium text-sm hover:bg-zinc-100 transition flex items-center justify-center gap-2"
          >
            <Disc3 className="w-4 h-4" /> Adicionar à fila imersiva
          </button>
        </form>

        {/* Tab audio capture note */}
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3 text-xs text-zinc-400 leading-relaxed">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-violet-300 flex-shrink-0 mt-0.5" />
            <p>
              Embeds de terceiros (YouTube, Spotify e Apple Music) bloqueiam leitura direta de FFT por CORS/DRM. Para o Ambilight e os visualizadores reagirem ao som real da aba, ative a captura sem eco:
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onStartTabCapture}
              className={`flex-1 py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-2 transition ${
                captureActive
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
              }`}
            >
              <MonitorSpeaker className="w-3.5 h-3.5" />
              {captureActive ? 'Captura ativa (sem eco)' : 'Capturar áudio da aba'}
            </button>
            {urlInput.trim() && (
              <a
                href={urlInput.trim()}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-3 rounded-xl border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 text-xs flex items-center gap-1.5"
              >
                Abrir link <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
