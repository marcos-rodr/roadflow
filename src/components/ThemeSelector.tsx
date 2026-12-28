import React, { useEffect, useState } from 'react';
import { Check, Moon, Palette, Search, Sun, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { APP_THEMES, type AppTheme } from '../themes/themes';

interface ThemeGridProps {
  compact?: boolean;
  search?: string;
}

export const ThemeGrid: React.FC<ThemeGridProps> = ({ compact = false, search = '' }) => {
  const { activeTheme, setTheme } = useApp();

  const q = search.trim().toLowerCase();
  const filtered = APP_THEMES.filter(
    (t) =>
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
  );

  const lightThemes = filtered.filter((t) => t.category === 'light');
  const darkThemes = filtered.filter((t) => t.category === 'dark');

  const renderGroup = (title: string, icon: React.ReactNode, items: AppTheme[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
          {icon}
          <span>{title}</span>
        </div>
        <div
          className={`grid gap-2.5 ${
            compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {items.map((theme) => {
            const isActive = activeTheme.id === theme.id;
            const [canvas, surface, accent, secondary] = theme.swatches;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setTheme(theme.id)}
                className={`group text-left rounded-2xl p-3 border transition-all flex items-start gap-3 ${
                  isActive
                    ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/50 ring-2 ring-brand-500/30'
                    : 'border-borderSubtle dark:border-slate-700/80 bg-[#F5F6FA] dark:bg-slate-800/50 hover:border-brand-400'
                }`}
              >
                {/* Mini VS Code-style layout preview */}
                <div
                  className="w-12 h-10 rounded-xl shrink-0 p-1.5 flex flex-col justify-between border border-black/10 dark:border-white/10 shadow-xs"
                  style={{ backgroundColor: canvas }}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: secondary }}
                    />
                  </div>
                  <div
                    className="h-3.5 w-full rounded-md border border-black/5 dark:border-white/10"
                    style={{ backgroundColor: surface }}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111827] dark:text-white truncate">
                      {theme.name}
                    </span>
                    {isActive && (
                      <span className="w-4 h-4 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400 line-clamp-1 mt-0.5">
                    {theme.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderGroup('Temas Claros (Light)', <Sun className="w-3.5 h-3.5" />, lightThemes)}
      {renderGroup('Temas Escuros (Dark)', <Moon className="w-3.5 h-3.5" />, darkThemes)}
      {filtered.length === 0 && (
        <p className="text-xs text-center text-[#6B7280] dark:text-slate-400 py-6">
          Nenhum tema encontrado para "{search}".
        </p>
      )}
    </div>
  );
};

interface ThemePickerModalProps {
  open: boolean;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({ open, onClose }) => {
  const { activeTheme } = useApp();
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setSearch('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#171422] rounded-2xl shadow-2xl border border-borderSubtle dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-borderSubtle dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-100 dark:bg-brand-900/50 text-brand-600 dark:text-brand-300 flex items-center justify-center">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Selecionar Tema de Cores
              </h3>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                Inspirado no VS Code • Atual: <strong>{activeTheme.name}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#6B7280] hover:bg-[#F5F6FA] dark:hover:bg-slate-800"
            aria-label="Fechar seletor de temas"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="relative">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar temas (ex: Dracula, Tokyo Night, Light+, Nord)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>

          <ThemeGrid compact search={search} />
        </div>
      </div>
    </div>
  );
};
