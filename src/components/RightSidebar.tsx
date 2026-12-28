import React, { useMemo, useState } from 'react';
import {
  Clock,
  Download,
  Moon,
  Palette,
  Sun,
  Upload,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { getLastNDays } from '../utils/date';
import { ThemePickerModal } from './ThemeSelector';

interface RightSidebarProps {
  onOpenTrack: (trackId: string) => void;
  onSeeAllTracks: () => void;
  onOpenBackup: () => void;
  onOpenTimerModal: () => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  onOpenTrack,
  onSeeAllTracks,
  onOpenBackup,
  onOpenTimerModal,
}) => {
  const {
    state,
    allTracks,
    globalStats,
    getTrackStats,
    triggerManualBackup,
    setTheme,
    activeTheme,
    timer,
  } = useApp();
  const [showThemePicker, setShowThemePicker] = useState(false);

  const initials = (state.profile.name || 'M')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Stacked bar chart data for last 7 days
  const chartData = useMemo(() => {
    const days = getLastNDays(7);
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    return days.map((dateKey) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const act = state.activity[dateKey];
      const row: Record<string, string | number> = {
        label: dayNames[dt.getDay()],
      };
      let hasTrackBreakdown = false;
      for (const tr of allTracks) {
        const val = act?.byTrack?.[tr.id]?.topics || 0;
        if (val > 0) hasTrackBreakdown = true;
        row[tr.id] = val;
      }
      // If user logged activity manually without track breakdown, attribute to first track
      if (!hasTrackBreakdown && act && (act.topicsCompleted > 0 || act.minutes > 0)) {
        const firstId = allTracks[0]?.id || 'frontend';
        row[firstId] = act.topicsCompleted || Math.ceil(act.minutes / 20);
      }
      return row;
    });
  }, [state.activity, allTracks]);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (globalStats.percent / 100) * circumference;

  return (
    <aside className="w-full xl:w-[295px] shrink-0 bg-white dark:bg-[#171422] xl:border-l border-t xl:border-t-0 border-borderSubtle dark:border-slate-800/80 p-5 flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#111827] dark:text-white">Seu Perfil</h3>
        <button
          type="button"
          onClick={() => setShowThemePicker(true)}
          title={`Tema atual: ${activeTheme.name} (Clique para escolher)`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800/60 hover:border-brand-400 transition-colors"
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Temas</span>
        </button>
      </div>

      {/* Avatar with purple progress ring */}
      <div className="flex flex-col items-center text-center">
        <div className="relative w-24 h-24 flex items-center justify-center">
          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              stroke="currentColor"
              className="text-[#EEF0F6] dark:text-slate-800"
              strokeWidth="5"
            />
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              stroke="url(#profileGrad)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500"
            />
            <defs>
              <linearGradient id="profileGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgb(var(--brand-600))" />
                <stop offset="100%" stopColor="rgb(var(--brand-400))" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-2.5 rounded-full overflow-hidden bg-brand-100 dark:bg-brand-900/50 flex items-center justify-center">
            {state.profile.avatarBase64 ? (
              <img
                src={state.profile.avatarBase64}
                alt={state.profile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xl font-extrabold text-brand-700 dark:text-brand-200">
                {initials}
              </span>
            )}
          </div>
          <span className="absolute -bottom-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-600 text-white shadow-sm">
            {globalStats.percent}%
          </span>
        </div>

        <h4 className="mt-3 text-base font-bold text-[#111827] dark:text-white">
          Olá, {state.profile.name}!
        </h4>
        <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5 max-w-[220px]">
          {state.profile.subtitle}
        </p>

        {/* 3 circular action buttons */}
        <div className="flex items-center justify-center gap-3 mt-4">
          <button
            type="button"
            onClick={triggerManualBackup}
            title="Backup Rápido (Exportar JSON)"
            className="w-10 h-10 rounded-full border border-borderSubtle dark:border-slate-700 flex items-center justify-center text-[#4B5563] dark:text-slate-300 hover:border-brand-400 hover:text-brand-600 transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenBackup}
            title="Importar JSON / Backup"
            className="w-10 h-10 rounded-full border border-borderSubtle dark:border-slate-700 flex items-center justify-center text-[#4B5563] dark:text-slate-300 hover:border-brand-400 hover:text-brand-600 transition-colors"
          >
            <Upload className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenTimerModal}
            title="Timer Pomodoro / Check-in de Estudo"
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
              timer.running
                ? 'border-brand-600 bg-brand-50 text-brand-600 animate-pulse'
                : 'border-borderSubtle dark:border-slate-700 text-[#4B5563] dark:text-slate-300 hover:border-brand-400 hover:text-brand-600'
            }`}
          >
            <Clock className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setTheme(activeTheme.category === 'dark' ? 'roadflow-light' : 'roadflow-dark')
            }
            title={
              activeTheme.category === 'dark'
                ? 'Alternar rápido para Claro'
                : 'Alternar rápido para Escuro'
            }
            className="w-10 h-10 rounded-full border border-borderSubtle dark:border-slate-700 flex items-center justify-center text-[#4B5563] dark:text-slate-300 hover:border-brand-400 hover:text-brand-600 transition-colors"
          >
            {activeTheme.category === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Stacked purple bar chart */}
      <div className="bg-[#F5F6FA] dark:bg-slate-800/40 rounded-2xl p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-[#111827] dark:text-slate-200">
            Atividade (7 dias)
          </span>
          <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-300">
            {globalStats.totalMinutes} min totais
          </span>
        </div>
        <div className="h-32 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barSize={16}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#9CA3AF' }}
              />
              <Tooltip
                cursor={{ fill: 'rgb(var(--brand-600) / 0.08)' }}
                contentStyle={{
                  borderRadius: '12px',
                  border: 'none',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                  fontSize: '11px',
                }}
              />
              {allTracks.slice(0, 5).map((tr, idx) => {
                const barColors = [
                  'rgb(var(--brand-600))',
                  'rgb(var(--brand-500))',
                  'rgb(var(--brand-400))',
                  'rgb(var(--brand-700))',
                  'rgb(var(--brand-300))',
                ];
                return (
                  <Bar
                    key={tr.id}
                    dataKey={tr.id}
                    name={tr.shortTag}
                    stackId="a"
                    fill={barColors[idx % barColors.length]}
                    radius={idx === Math.min(allTracks.length, 5) - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                  />
                );
              })}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Suas Trilhas */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-bold text-[#111827] dark:text-white">Suas Trilhas</h4>
          <span className="text-xs text-[#6B7280] dark:text-slate-400">
            {allTracks.length} trilhas
          </span>
        </div>

        <div className="space-y-2.5">
          {allTracks.slice(0, 5).map((track, idx) => {
            const st = getTrackStats(track);
            const avatarClasses = [
              'bg-brand-600',
              'bg-brand-500',
              'bg-brand-700',
              'bg-brand-400',
              'bg-brand-800',
            ];
            return (
              <div
                key={track.id}
                className="flex items-center justify-between gap-2 py-1"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 ${
                      avatarClasses[idx % avatarClasses.length]
                    }`}
                  >
                    {track.shortTag.slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111827] dark:text-slate-200 truncate">
                      {track.name}
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                      {st.percent}% · {st.completed}/{st.total}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTrack(track.id)}
                  className="px-3 py-1 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold shrink-0 transition-colors"
                >
                  Abrir
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onSeeAllTracks}
          className="mt-4 w-full py-2.5 rounded-full bg-brand-100 hover:bg-brand-200 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 text-xs font-bold transition-colors"
        >
          Ver Todas
        </button>
      </div>

      <ThemePickerModal open={showThemePicker} onClose={() => setShowThemePicker(false)} />
    </aside>
  );
};
