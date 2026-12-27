import React, { useEffect, useRef } from 'react';
import { Upload, X } from 'lucide-react';
import { Track } from '../../types';

interface LyricsPanelProps {
  track: Track | null;
  currentTime: number;
  onSeek: (time: number) => void;
  onImportLrc: (file: File) => void;
  onClose: () => void;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  track,
  currentTime,
  onSeek,
  onImportLrc,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const synced = track?.lyrics || [];
  let activeIndex = -1;
  for (let i = 0; i < synced.length; i++) {
    if (currentTime >= synced[i].time) activeIndex = i;
    else break;
  }

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeIndex]);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#050505]/70 backdrop-blur-3xl animate-fade-in">
      <div className="flex items-center justify-between px-6 md:px-10 py-5 border-b border-white/10">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-zinc-400">Letras</p>
          <h3 className="text-lg font-medium text-white truncate max-w-md">
            {track ? track.title : 'Nenhuma música'}
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".lrc,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportLrc(f);
            }}
          />
          <button
            onClick={() => inputRef.current?.click()}
            className="aura-glass-subtle px-3.5 py-2 rounded-full text-xs text-zinc-200 hover:bg-white/10 transition flex items-center gap-2"
          >
            <Upload className="w-3.5 h-3.5" /> Importar .LRC
          </button>
          <button
            onClick={onClose}
            aria-label="Fechar letras"
            className="p-2 rounded-full hover:bg-white/10 transition text-zinc-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 md:px-20 py-16 flex flex-col items-center">
        {synced.length > 0 ? (
          <div className="w-full max-w-3xl space-y-6 text-center">
            {synced.map((line, i) => {
              const isActive = i === activeIndex;
              const isPast = i < activeIndex;
              return (
                <button
                  key={`${i}-${line.time}`}
                  ref={isActive ? activeRef : undefined}
                  onClick={() => onSeek(line.time)}
                  className={`block w-full text-center transition-all duration-500 font-semibold leading-tight ${
                    isActive
                      ? 'text-3xl md:text-5xl text-white scale-105 aura-text-glow'
                      : isPast
                      ? 'text-xl md:text-3xl text-zinc-500/70 hover:text-zinc-300'
                      : 'text-xl md:text-3xl text-zinc-400/50 hover:text-zinc-200 blur-[0.5px]'
                  }`}
                >
                  {line.text}
                </button>
              );
            })}
          </div>
        ) : track?.plainLyrics ? (
          <pre className="whitespace-pre-wrap text-center text-xl md:text-2xl text-zinc-200/90 font-sans max-w-2xl leading-relaxed">
            {track.plainLyrics}
          </pre>
        ) : (
          <div className="my-auto text-center space-y-3">
            <p className="text-xl text-zinc-400">Nenhuma letra disponível para esta música.</p>
            <p className="text-sm text-zinc-500">Importe um arquivo .LRC ou .TXT para sincronizar.</p>
          </div>
        )}
      </div>
    </div>
  );
};
