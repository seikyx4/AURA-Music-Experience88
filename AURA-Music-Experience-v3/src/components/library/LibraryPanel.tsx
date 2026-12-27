import React, { useMemo, useState } from 'react';
import { Heart, Music, Plus, Search, Trash2, X } from 'lucide-react';
import { Track } from '../../types';
import { formatTime } from '../../utils/demoTracks';

interface LibraryPanelProps {
  tracks: Track[];
  currentTrackId?: string;
  onSelectTrack: (track: Track) => void;
  onRemoveTrack: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onAddFiles: () => void;
  onClose: () => void;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  tracks,
  currentTrackId,
  onSelectTrack,
  onRemoveTrack,
  onToggleFavorite,
  onAddFiles,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'artist' | 'duration'>('title');
  const [onlyFavs, setOnlyFavs] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks
      .filter((t) => (!onlyFavs || t.favorite))
      .filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'duration') return a.duration - b.duration;
        return a[sortBy].localeCompare(b[sortBy]);
      });
  }, [tracks, query, sortBy, onlyFavs]);

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md aura-glass border-l border-white/10 flex flex-col">
      <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
        <div>
          <h3 className="text-base font-medium text-white">Biblioteca</h3>
          <p className="text-xs text-zinc-400">{tracks.length} faixa(s) na fila</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onAddFiles}
            className="aura-glass-subtle px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 hover:bg-white/10 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar
          </button>
          <button onClick={onClose} aria-label="Fechar biblioteca" className="p-2 rounded-full hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-5 py-3 space-y-3 border-b border-white/5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar música ou artista..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500/60"
          />
        </div>
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            {(['title', 'artist', 'duration'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setSortBy(k)}
                className={`px-2.5 py-1 rounded-full transition ${
                  sortBy === k ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {k === 'title' ? 'Nome' : k === 'artist' ? 'Artista' : 'Duração'}
              </button>
            ))}
          </div>
          <button
            onClick={() => setOnlyFavs((v) => !v)}
            className={`px-2.5 py-1 rounded-full flex items-center gap-1 transition ${
              onlyFavs ? 'bg-pink-500/20 text-pink-300' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Heart className="w-3 h-3" /> Favoritos
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {filtered.map((t) => {
          const active = t.id === currentTrackId;
          return (
            <div
              key={t.id}
              onClick={() => onSelectTrack(t)}
              className={`group flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition ${
                active ? 'bg-white/12 border border-white/10' : 'hover:bg-white/5 border border-transparent'
              }`}
            >
              <div
                className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center"
                style={{
                  background: t.coverUrl
                    ? undefined
                    : `linear-gradient(135deg, ${t.palette?.primary || '#8B5CF6'}, ${t.palette?.secondary || '#3B82F6'})`,
                }}
              >
                {t.coverUrl ? (
                  <img src={t.coverUrl} alt={t.title} className="w-full h-full object-cover" />
                ) : (
                  <Music className="w-4 h-4 text-white/80" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${active ? 'text-white font-medium' : 'text-zinc-200'}`}>
                  {t.title}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {t.artist} {t.isDemo ? '• Demo' : ''}
                </p>
              </div>
              <span className="text-[11px] text-zinc-500 tabular-nums">{formatTime(t.duration)}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(t.id);
                }}
                aria-label="Favoritar"
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <Heart className={`w-3.5 h-3.5 ${t.favorite ? 'fill-pink-500 text-pink-500' : 'text-zinc-500'}`} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveTrack(t.id);
                }}
                aria-label="Remover"
                className="p-1.5 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-center text-sm text-zinc-500 py-12">Nenhuma música encontrada.</p>
        )}
      </div>

      <div className="px-5 py-3 border-t border-white/10 text-[11px] text-zinc-500 leading-relaxed">
        Arquivos locais são processados apenas no navegador. Por segurança do browser, é necessário selecioná-los novamente após recarregar a página.
      </div>
    </aside>
  );
};
