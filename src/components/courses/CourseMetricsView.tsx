import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Headphones,
  Play,
  Star,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CourseModule, CourseStage, LocalCourse } from '../../types/course';
import { useCourses } from '../../context/CourseContext';
import { CourseHeatmapCard } from './CourseHeatmapCard';

interface CourseMetricsViewProps {
  course: LocalCourse;
  onJumpToStage: (stageId: string) => void;
  onOpenModule: (stage: CourseStage, mod: CourseModule) => void;
}

export const CourseMetricsView: React.FC<CourseMetricsViewProps> = ({
  course,
  onJumpToStage,
  onOpenModule,
}) => {
  const { getCourseMetrics, getModuleStats } = useCourses();
  const [chartMetric, setChartMetric] = useState<'lessons' | 'minutes'>('lessons');

  const metrics = useMemo(() => getCourseMetrics(course), [course, getCourseMetrics]);

  // Next modules to study (partially completed first, then next pending)
  const suggestedModules = useMemo(() => {
    const inProgress: { stage: CourseStage; mod: CourseModule; pct: number; done: number; total: number }[] = [];
    const pending: { stage: CourseStage; mod: CourseModule; pct: number; done: number; total: number }[] = [];

    for (const stage of course.stages) {
      for (const mod of stage.modules) {
        const ms = getModuleStats(mod);
        if (ms.total === 0 || ms.completed === ms.total) continue;
        const item = { stage, mod, pct: ms.percent, done: ms.completed, total: ms.total };
        if (ms.completed > 0) inProgress.push(item);
        else pending.push(item);
      }
    }
    return [...inProgress, ...pending].slice(0, 6);
  }, [course.stages, getModuleStats]);

  const stageChartData = useMemo(
    () =>
      metrics.stageBreakdown.map((s) => ({
        name: s.name.length > 18 ? `${s.name.slice(0, 17)}…` : s.name,
        fullName: s.name,
        percent: s.percent,
        completed: s.completedLessons,
        total: s.totalLessons,
      })),
    [metrics.stageBreakdown]
  );

  const formattedStudyTime = useMemo(() => {
    const hrs = Math.floor(metrics.totalMinutes / 60);
    const mins = metrics.totalMinutes % 60;
    if (hrs === 0) return `${mins}m`;
    return `${hrs}h ${mins}m`;
  }, [metrics.totalMinutes]);

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards (RoadFlow Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-brand-600" /> Progresso do Curso
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {metrics.percent}%
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            {metrics.completedLessons}/{metrics.totalLessons} aulas · {metrics.completedModules}/
            {metrics.totalModules} módulos
          </p>
        </div>

        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <Clock className="w-4 h-4 text-indigo-500" /> Tempo Dedicado
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {formattedStudyTime}
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            {metrics.activeDays} dias ativos · média {metrics.avgMinutesPerActiveDay} min/dia
          </p>
        </div>

        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <TrendingUp className="w-4 h-4 text-emerald-600" /> Ritmo Semanal
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {metrics.weeklyVelocity} aulas/sem
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            {metrics.completedLast7Days} concluídas nos últimos 7 dias
          </p>
        </div>

        <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
            <Flame className="w-4 h-4 text-amber-500" /> Sequência & Previsão
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#111827] dark:text-white">
            {metrics.currentStreak} {metrics.currentStreak === 1 ? 'dia' : 'dias'}
          </p>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            Recorde: {metrics.longestStreak}d ·{' '}
            {metrics.estimatedWeeksLeft
              ? `Previsão: ~${metrics.estimatedWeeksLeft} sem`
              : metrics.percent === 100
              ? 'Curso concluído!'
              : 'Conclua aulas p/ previsão'}
          </p>
        </div>
      </div>

      {/* Course Dedicated Heatmap */}
      <CourseHeatmapCard course={course} />

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Activity Last 14 Days */}
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Desempenho Diário (Últimos 14 Dias)
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-slate-400">
                Acompanhe sua constância no curso.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-[#F5F6FA] dark:bg-slate-800 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setChartMetric('lessons')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  chartMetric === 'lessons'
                    ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                    : 'text-[#6B7280] dark:text-slate-400'
                }`}
              >
                Aulas
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('minutes')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  chartMetric === 'minutes'
                    ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                    : 'text-[#6B7280] dark:text-slate-400'
                }`}
              >
                Minutos
              </button>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.last14Days} barSize={16}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F6" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey={chartMetric === 'lessons' ? 'lessonsCompleted' : 'minutes'}
                  name={chartMetric === 'lessons' ? 'Aulas concluídas' : 'Minutos estudados'}
                  fill="rgb(var(--brand-600))"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stage Completion Chart */}
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#111827] dark:text-white">
              Avanço por Etapa (%)
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Percentual de aulas concluídas em cada etapa do curso.
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} barSize={20}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF0F6" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 10, fill: '#9CA3AF' }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  formatter={(value: number) => [`${value}%`, 'Concluído']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="percent" fill="rgb(var(--brand-500))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Distribution & Stage Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stage Breakdown List */}
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-4">
            Detalhamento por Etapa
          </h3>
          <div className="space-y-3.5 max-h-[340px] overflow-y-auto pr-1">
            {metrics.stageBreakdown.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onJumpToStage(st.id)}
                className="w-full text-left group"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-[#111827] dark:text-slate-100 group-hover:text-brand-600 truncate pr-2">
                    {st.name}
                  </span>
                  <span className="text-[#6B7280] dark:text-slate-400 shrink-0">
                    {st.completedLessons}/{st.totalLessons} aulas ·{' '}
                    <strong className="text-brand-600 dark:text-brand-300">{st.percent}%</strong>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      st.percent === 100 ? 'bg-emerald-500' : 'bg-brand-600'
                    }`}
                    style={{ width: `${st.percent}%` }}
                  />
                </div>
                <p className="text-[10px] text-[#9CA3AF] mt-0.5">
                  {st.completedModules} de {st.totalModules} módulos concluídos
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Status Overview & Recommended Next Modules */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
            <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-3">
              Raio-X do Conteúdo
            </h3>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Concluídas
                </p>
                <p className="text-lg font-extrabold text-emerald-800 dark:text-emerald-200">
                  {metrics.completedLessons}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-brand-50/80 dark:bg-brand-950/40 border border-brand-200/60 dark:border-brand-800/50">
                <p className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                  Em andamento
                </p>
                <p className="text-lg font-extrabold text-brand-800 dark:text-brand-200">
                  {metrics.inProgressLessons}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/70 border border-borderSubtle dark:border-slate-700">
                <p className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                  Pendentes
                </p>
                <p className="text-lg font-extrabold text-[#111827] dark:text-white">
                  {metrics.pendingLessons}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-borderSubtle dark:border-slate-800 text-xs">
              <div className="flex items-center gap-1.5 text-[#4B5563] dark:text-slate-300">
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  <strong>{metrics.favoritesCount}</strong> favoritas
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[#4B5563] dark:text-slate-300">
                <Headphones className="w-3.5 h-3.5 text-indigo-500" />
                <span>
                  <strong>{metrics.totalAudios}</strong> áudios
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[#4B5563] dark:text-slate-300">
                <FileText className="w-3.5 h-3.5 text-brand-600" />
                <span>
                  <strong>{metrics.totalMaterials}</strong> materiais
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
            <h3 className="text-sm font-bold text-[#111827] dark:text-white mb-3 flex items-center gap-2">
              <Award className="w-4 h-4 text-brand-600" /> Próximos Módulos para Focar
            </h3>
            {suggestedModules.length === 0 ? (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                Parabéns! Todos os módulos deste curso foram concluídos.
              </p>
            ) : (
              <div className="space-y-2">
                {suggestedModules.map(({ stage, mod, pct, done, total }) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => onOpenModule(stage, mod)}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 hover:ring-1 hover:ring-brand-400 transition-all text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111827] dark:text-white truncate">
                        {mod.name}
                      </p>
                      <p className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                        {stage.name} · {done}/{total} aulas ({pct}%)
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-600 text-white text-[10px] font-bold shrink-0">
                      <Play className="w-2.5 h-2.5 fill-current" /> Abrir
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
