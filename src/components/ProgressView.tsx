import React, { useMemo } from 'react';
import { Award, Flame, Gauge, Target, TrendingUp, Trophy } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import type { Classification } from '../types/roadmap';
import { getLastNDays } from '../utils/date';
import { HeatmapCard } from './HeatmapCard';

export const ProgressView: React.FC = () => {
  const { allTracks, state, globalStats, getTopicProgress, getTrackStats } = useApp();

  // Classification breakdown
  const classBreakdown = useMemo(() => {
    const counts: Record<Classification, { total: number; done: number }> = {
      Recomendado: { total: 0, done: 0 },
      Alternativa: { total: 0, done: 0 },
      'Ordem Livre': { total: 0, done: 0 },
      'Tópico Geral': { total: 0, done: 0 },
    };

    for (const tr of allTracks) {
      for (const bl of tr.blocks) {
        for (const tp of bl.topics) {
          const prog = getTopicProgress(tp.id);
          const cls = prog.customClassification || tp.classification;
          counts[cls].total++;
          if (prog.status === 'completed') counts[cls].done++;
        }
      }
    }
    return counts;
  }, [allTracks, getTopicProgress]);

  // 14-day stacked chart
  const chart14Days = useMemo(() => {
    const days = getLastNDays(14);
    return days.map((dateKey) => {
      const act = state.activity[dateKey];
      const [, m, d] = dateKey.split('-');
      const row: Record<string, string | number> = { date: `${d}/${m}` };
      let hasBreakdown = false;
      for (const tr of allTracks.slice(0, 5)) {
        const val = act?.byTrack?.[tr.id]?.topics || 0;
        if (val > 0) hasBreakdown = true;
        row[tr.id] = val;
      }
      if (!hasBreakdown && act && act.topicsCompleted > 0) {
        row[allTracks[0]?.id || 'frontend'] = act.topicsCompleted;
      }
      return row;
    });
  }, [state.activity, allTracks]);

  // Achievements
  const achievements = useMemo(() => {
    const anyStageCompleted = allTracks.some((tr) =>
      tr.stages.some((st) => {
        const tps = tr.blocks.filter((b) => b.stageId === st.id).flatMap((b) => b.topics);
        return tps.length > 0 && tps.every((t) => getTopicProgress(t.id).status === 'completed');
      })
    );
    const anyHalfTrack = allTracks.some((tr) => getTrackStats(tr).percent >= 50);

    return [
      {
        title: 'Primeiro Passo',
        desc: 'Concluiu seu 1º tópico no RoadFlow',
        unlocked: globalStats.completedTopics >= 1,
      },
      {
        title: 'Etapa Fechada',
        desc: 'Completou 100% de uma etapa inteira',
        unlocked: anyStageCompleted,
      },
      {
        title: 'Consistência Semanal',
        desc: '7 dias seguidos registrando estudos',
        unlocked: globalStats.longestStreak >= 7,
      },
      {
        title: 'Meio Caminho',
        desc: 'Atingiu 50% em uma trilha completa',
        unlocked: anyHalfTrack,
      },
    ];
  }, [allTracks, globalStats, getTopicProgress, getTrackStats]);

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <Target className="w-4 h-4 text-brand-600" /> Progresso Global
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {globalStats.percent}%
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            {globalStats.completedTopics} de {globalStats.totalTopics} tópicos
          </p>
        </div>

        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <Flame className="w-4 h-4 text-orange-500" /> Sequência Atual
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {globalStats.currentStreak} dias
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            Recorde: {globalStats.longestStreak} dias
          </p>
        </div>

        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <Gauge className="w-4 h-4 text-brand-600" /> Velocidade Média
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {globalStats.weeklyVelocity}/sem
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            Média das últimas 4 semanas
          </p>
        </div>

        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <TrendingUp className="w-4 h-4 text-emerald-600" /> Previsão
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {globalStats.estimatedWeeksLeft ? `~${globalStats.estimatedWeeksLeft} sem` : '—'}
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            Para concluir tudo no ritmo atual
          </p>
        </div>
      </div>

      {/* Expanded Heatmap */}
      <HeatmapCard />

      {/* Two-column Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stacked 14-day bar chart */}
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-4">
            Atividade nos Últimos 14 Dias (por Trilha)
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart14Days} barSize={16}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F6" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <Tooltip />
                {allTracks.slice(0, 5).map((tr, idx) => (
                  <Bar
                    key={tr.id}
                    dataKey={tr.id}
                    name={tr.shortTag}
                    stackId="a"
                    fill={tr.color}
                    radius={idx === Math.min(allTracks.length, 5) - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Progress by Classification */}
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-1">
            Progresso por Classificação (Foco no Essencial)
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mb-4">
            Priorize os tópicos Recomendados antes de explorar alternativas.
          </p>
          <div className="space-y-4">
            {(Object.keys(classBreakdown) as Classification[]).map((cls) => {
              const { total, done } = classBreakdown[cls];
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              return (
                <div key={cls}>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-[#111827] dark:text-slate-200">{cls}</span>
                    <span className="text-brand-600 dark:text-brand-300">
                      {done}/{total} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EEF0F6] dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#7C2AE8] to-[#9333EA] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Achievements */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="flex items-center gap-2 mb-4">
          <Trophy className="w-4 h-4 text-brand-600" />
          <h3 className="text-sm font-bold text-[#111827] dark:text-white">Marcos & Conquistas</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {achievements.map((ach) => (
            <div
              key={ach.title}
              className={`p-3.5 rounded-2xl border transition-all ${
                ach.unlocked
                  ? 'bg-brand-50/70 dark:bg-brand-950/30 border-brand-200 dark:border-brand-800/50'
                  : 'bg-[#F5F6FA] dark:bg-slate-800/40 border-transparent opacity-60'
              }`}
            >
              <Award
                className={`w-5 h-5 mb-2 ${
                  ach.unlocked ? 'text-brand-600' : 'text-[#9CA3AF]'
                }`}
              />
              <p className="text-xs font-bold text-[#111827] dark:text-white">{ach.title}</p>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">{ach.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
