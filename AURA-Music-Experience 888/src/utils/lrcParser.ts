import { LyricLine } from '../types';

export function parseLRC(content: string): { synced: LyricLine[]; plain: string } {
  const lines = content.split(/\r?\n/);
  const synced: LyricLine[] = [];
  const plainLines: string[] = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const matches = Array.from(rawLine.matchAll(timeRegex));
    const text = rawLine.replace(timeRegex, '').trim();

    if (matches.length > 0 && text) {
      for (const m of matches) {
        const min = parseInt(m[1], 10);
        const sec = parseInt(m[2], 10);
        const msStr = m[3] || '0';
        const ms = parseInt(msStr.padEnd(3, '0').slice(0, 3), 10);
        synced.push({ time: min * 60 + sec + ms / 1000, text });
      }
    } else if (text && !rawLine.startsWith('[')) {
      plainLines.push(text);
    }
  }

  synced.sort((a, b) => a.time - b.time);
  return {
    synced,
    plain: synced.length > 0 ? synced.map((l) => l.text).join('\n') : plainLines.join('\n'),
  };
}
