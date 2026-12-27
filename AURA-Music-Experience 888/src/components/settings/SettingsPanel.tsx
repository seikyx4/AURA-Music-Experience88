import React, { useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { AuraSettings, ColorMode, VisualizerMode } from '../../types';
import { VISUAL_PRESETS } from '../../utils/presets';

interface SettingsPanelProps {
  settings: AuraSettings;
  onChange: (patch: Partial<AuraSettings>) => void;
  onApplyPreset: (presetId: string) => void;
  onReset: () => void;
  onClose: () => void;
}

const VISUALIZERS: Array<{ id: VisualizerMode; label: string }> = [
  { id: 'aura', label: 'Aura' },
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'waveform', label: 'Waveform' },
  { id: 'circular', label: 'Circular' },
  { id: 'particles', label: 'Partículas' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'orb', label: 'Orb' },
  { id: 'ambilight', label: 'Ambilight' },
];

const COLOR_MODES: Array<{ id: ColorMode; label: string }> = [
  { id: 'auto', label: 'Auto (Capa)' },
  { id: 'duo', label: 'Duas Cores' },
  { id: 'rainbow', label: 'Arco-íris' },
  { id: 'purple', label: 'Roxo' },
  { id: 'blue', label: 'Azul' },
  { id: 'red', label: 'Vermelho' },
  { id: 'green', label: 'Verde' },
  { id: 'white', label: 'Branco' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onChange,
  onApplyPreset,
  onReset,
  onClose,
}) => {
  const [tab, setTab] = useState<'presets' | 'lighting' | 'interface' | 'perf'>('presets');

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aura-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onChange(parsed);
      } catch {
        // invalid json
      }
    };
    reader.readAsText(file);
  };

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md aura-glass border-l border-white/10 flex flex-col">
      <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
        <div>
          <h3 className="text-base font-medium text-white">Personalização</h3>
          <p className="text-xs text-zinc-400">Ajuste a atmosfera em tempo real</p>
        </div>
        <button onClick={onClose} aria-label="Fechar configurações" className="p-2 rounded-full hover:bg-white/10">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex px-4 pt-3 gap-1 border-b border-white/5 text-xs">
        {[
          { id: 'presets', label: 'Presets' },
          { id: 'lighting', label: 'Iluminação' },
          { id: 'interface', label: 'Interface' },
          { id: 'perf', label: 'Desempenho' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-3 py-2 border-b-2 transition ${
              tab === t.id ? 'border-white text-white' : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-sm">
        {tab === 'presets' && (
          <>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-zinc-400 mb-3">Visualizador</p>
              <div className="grid grid-cols-4 gap-2">
                {VISUALIZERS.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => onChange({ visualizer: v.id })}
                    className={`py-2 px-2 rounded-xl text-xs border transition ${
                      settings.visualizer === v.id
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-white/5 border-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-zinc-400 mb-3">Ambientes</p>
              <div className="grid grid-cols-2 gap-2.5">
                {VISUAL_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onApplyPreset(p.id)}
                    className={`p-3 rounded-2xl text-left border transition ${
                      settings.activePreset === p.id
                        ? 'bg-white/12 border-white/30'
                        : 'bg-white/5 border-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ background: `linear-gradient(135deg, ${p.colors[0]}, ${p.colors[1]})` }}
                      />
                      <span className="text-xs font-medium text-white">{p.name}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">{p.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'lighting' && (
          <div className="space-y-5">
            <label className="flex items-center justify-between">
              <span className="text-zinc-200">Efeito Ambilight</span>
              <input
                type="checkbox"
                checked={settings.ambilightEnabled}
                onChange={(e) => onChange({ ambilightEnabled: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-zinc-200">Iluminação nas bordas</span>
              <input
                type="checkbox"
                checked={settings.edgeLighting}
                onChange={(e) => onChange({ edgeLighting: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
            </label>

            <div>
              <p className="text-xs text-zinc-400 mb-2">Modo de cor</p>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onChange({ colorMode: m.id })}
                    className={`px-2.5 py-1.5 rounded-full text-xs border transition ${
                      settings.colorMode === m.id
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-white/5 border-white/5 text-zinc-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {([
              ['Intensidade', 'intensity', 0.2, 1.5, 0.05],
              ['Opacidade', 'opacity', 0.2, 1, 0.05],
              ['Desfoque (px)', 'blur', 40, 160, 5],
              ['Sensibilidade ao áudio', 'sensitivity', 0.3, 2, 0.05],
              ['Reatividade graves', 'bassReactivity', 0, 2, 0.1],
              ['Reatividade agudos', 'trebleReactivity', 0, 2, 0.1],
              ['Saturação', 'saturation', 0.5, 1.8, 0.05],
              ['Velocidade', 'speed', 0.2, 2, 0.1],
            ] as const).map(([label, key, min, max, step]) => (
              <div key={key} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-300">{label}</span>
                  <span className="text-zinc-500 tabular-nums">{settings[key]}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={settings[key]}
                  onChange={(e) => onChange({ [key]: parseFloat(e.target.value) })}
                  className="w-full aura-slider"
                />
              </div>
            ))}
          </div>
        )}

        {tab === 'interface' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300">Tamanho da capa</span>
                <span className="text-zinc-500">{settings.coverSize}px</span>
              </div>
              <input
                type="range"
                min={200}
                max={420}
                step={10}
                value={settings.coverSize}
                onChange={(e) => onChange({ coverSize: parseInt(e.target.value, 10) })}
                className="w-full aura-slider"
              />
            </div>

            {([
              ['Ocultar controles automaticamente', 'autoHideControls'],
              ['Modo Papel de Parede (Ambient)', 'ambientMode'],
              ['Rotação estilo Vinil', 'vinylSpin'],
              ['Partículas luminosas', 'particlesEnabled'],
              ['Exibir relógio discreto', 'showClock'],
              ['Exibir visualizador', 'showVisualizer'],
              ['Exibir FPS', 'showFps'],
            ] as const).map(([label, key]) => (
              <label key={key} className="flex items-center justify-between text-zinc-200">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => onChange({ [key]: e.target.checked })}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>
            ))}
          </div>
        )}

        {tab === 'perf' && (
          <div className="space-y-5">
            <div>
              <p className="text-xs text-zinc-400 mb-2">Qualidade visual</p>
              <div className="grid grid-cols-3 gap-2">
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => onChange({ quality: q })}
                    className={`py-2 rounded-xl text-xs border transition ${
                      settings.quality === q
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-white/5 border-white/5 text-zinc-400'
                    }`}
                  >
                    {q === 'low' ? 'Baixa' : q === 'medium' ? 'Média' : 'Alta'}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between text-zinc-200">
              <span>Modo economia de bateria</span>
              <input
                type="checkbox"
                checked={settings.batterySaver}
                onChange={(e) => onChange({ batterySaver: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
            </label>
            <div className="pt-2 border-t border-white/10 space-y-2">
              <p className="text-xs text-zinc-400">Backup das configurações</p>
              <div className="flex gap-2">
                <button
                  onClick={exportJson}
                  className="flex-1 aura-glass-subtle py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 hover:bg-white/10"
                >
                  <Download className="w-3.5 h-3.5" /> Exportar JSON
                </button>
                <label className="flex-1 aura-glass-subtle py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 hover:bg-white/10 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Importar JSON
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="p-5 border-t border-white/10">
        <button
          onClick={onReset}
          className="w-full py-2.5 rounded-xl border border-white/10 hover:bg-white/10 text-xs text-zinc-300 flex items-center justify-center gap-2 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restaurar configurações padrão
        </button>
      </div>
    </aside>
  );
};
