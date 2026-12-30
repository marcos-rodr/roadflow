import React, { useMemo, useState } from 'react';
import { Calendar, Edit3, Flame, Trophy } from 'lucide-react';
import type { LocalCourse } from '../../types/course';
import { useCourses } from '../../context/CourseContext';
import { buildHeatmapGrid, formatDateBR, getTodayKey } from '../../utils/date';

type CourseHeatmapMetric = 'lessons' | 'sessions' | 'minutes';

interface CourseHeatmapCardProps {
  course: LocalCourse;
}

export const CourseHeatmapCard: React.FC<CourseHeatmapCardProps> = ({ course }) => {
  const { getCourseActivity, setCourseDayActivity, getCourseMetrics } = useCourses();
  const [metric, setMetric] = useState<CourseHeatmapMetric>('lessons');
  const [yearFilter, setYearFilter] = useState<'rolling' | number>('rolling');
  const [hoveredCell, setHoveredCell] = useState<{
    date: string;
    lessons: number;
    sessions: number;
    minutes: number;
  } | null>(null);

  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editLessons, setEditLessons] = useState(0);
  const [editMinutes, setEditMinutes] = useState(0);
  const [editSessions, setEditSessions] = useState(0);

  const activityMap = getCourseActivity(course.id);
  const metrics = useMemo(() => getCourseMetrics(course), [course, getCourseMetrics]);
  const currentYear = new Date().getFullYear();
  const weeks = useMemo(() => buildHeatmapGrid(yearFilter), [yearFilter]);

  const getValue = (dateKey: string): number => {
    const act = activityMap[dateKey];
    if (!act) return 0;
    if (metric === 'lessons') return act.lessonsCompleted;
    if (metric === 'sessions') return act.sessions;
    return act.minutes;
  };

  const getCellColor = (value: number, inRange: boolean): string => {
    if (!inRange) return 'bg-transparent';
    if (value <= 0) return 'bg-[#E6E9F2] dark:bg-slate-800/80';

    if (metric === 'minutes') {
      if (value < 15) return 'bg-brand-400 dark:bg-brand-500/60';
      if (value < 30) return 'bg-brand-500 dark:bg-brand-500';
      if (value < 60) return 'bg-brand-600 dark:bg-brand-400';
      return 'bg-brand-700 dark:bg-brand-300';
    }

    if (value === 1) return 'bg-brand-400 dark:bg-brand-500/60';
    if (value === 2) return 'bg-brand-500 dark:bg-brand-500';
    if (value === 3) return 'bg-brand-600 dark:bg-brand-400';
    return 'bg-brand-700 dark:bg-brand-300';
  };

  const openEditModal = (dateKey: string) => {
    const act = activityMap[dateKey];
    setEditingDate(dateKey);
    setEditLessons(act?.lessonsCompleted || 0);
    setEditMinutes(act?.minutes || 0);
    setEditSessions(act?.sessions || 0);
  };

  const saveEditModal = () => {
    if (!editingDate) return;
    setCourseDayActivity(course.id, editingDate, {
      lessonsCompleted: editLessons,
      minutes: editMinutes,
      sessions: editSessions,
    });
    setEditingDate(null);
  };

  return (
    <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-[#111827] dark:text-white">
              Heatmap do Curso — {course.name}
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">
              <Flame className="w-3 h-3" /> {metrics.currentStreak}d sequência
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Trophy className="w-3 h-3 text-amber-500" /> Recorde: {metrics.longestStreak}d
            </span>
          </div>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Clique em qualquer dia para registrar ou ajustar seu histórico de estudo neste curso.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F5F6FA] dark:bg-slate-800/80 p-1 text-xs">
            {(
              [
                ['lessons', 'Aulas'],
                ['sessions', 'Sessões'],
                ['minutes', 'Minutos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  metric === key
                    ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-sm'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={yearFilter}
            onChange={(e) =>
              setYearFilter(e.target.value === 'rolling' ? 'rolling' : Number(e.target.value))
            }
            className="text-xs font-medium bg-[#F5F6FA] dark:bg-slate-800/80 border border-borderSubtle dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#111827] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          >
            <option value="rolling">Últimos 365 dias</option>
            <option value={currentYear}>{currentYear}</option>
            <option value={currentYear - 1}>{currentYear - 1}</option>
          </select>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex gap-[3px] min-w-max">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-[3px]">
              {week.map((cell) => {
                const act = activityMap[cell.date];
                const val = getValue(cell.date);
                const isToday = cell.date === getTodayKey();
                return (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={!cell.inRange}
                    onClick={() => cell.inRange && openEditModal(cell.date)}
                    onMouseEnter={() =>
                      cell.inRange &&
                      setHoveredCell({
                        date: cell.date,
                        lessons: act?.lessonsCompleted || 0,
                        sessions: act?.sessions || 0,
                        minutes: act?.minutes || 0,
                      })
                    }
                    onMouseLeave={() => setHoveredCell(null)}
                    title={
                      cell.inRange
                        ? `${formatDateBR(cell.date)}: ${act?.lessonsCompleted || 0} aulas, ${act?.minutes || 0} min`
                        : ''
                    }
                    className={`w-[11px] h-[11px] sm:w-[12px] sm:h-[12px] rounded-[3px] transition-transform ${
                      cell.inRange ? 'hover:scale-125 cursor-pointer' : 'pointer-events-none'
                    } ${getCellColor(val, cell.inRange)} ${
                      isToday
                        ? 'ring-1 ring-brand-600 ring-offset-1 dark:ring-offset-slate-900'
                        : ''
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Footer legend & live hover info */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2 border-t border-borderSubtle/70 dark:border-slate-800/80 text-xs text-[#6B7280] dark:text-slate-400">
        <div className="min-h-[18px]">
          {hoveredCell ? (
            <span className="font-medium text-[#111827] dark:text-slate-200">
              {formatDateBR(hoveredCell.date)} — {hoveredCell.lessons} aulas · {hoveredCell.sessions}{' '}
              sessões · {hoveredCell.minutes} min
            </span>
          ) : (
            <span>
              {metrics.activeDays} dias ativos registrados em {course.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span>Menos</span>
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[#E6E9F2] dark:bg-slate-800/80" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-brand-400 dark:bg-brand-500/60" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-brand-500 dark:bg-brand-500" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-brand-600 dark:bg-brand-400" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-brand-700 dark:bg-brand-300" />
          <span>Mais</span>
        </div>
      </div>

      {/* Edit Day Modal */}
      {editingDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#1E1A2D] rounded-2xl p-5 w-full max-w-sm shadow-xl border border-borderSubtle dark:border-slate-700">
            <div className="flex items-center gap-2 mb-3">
              <Calendar className="w-4 h-4 text-brand-600" />
              <h4 className="font-bold text-sm text-[#111827] dark:text-white">
                {course.name} · {formatDateBR(editingDate)}
              </h4>
            </div>
            <div className="space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-[#6B7280] dark:text-slate-400">
                  Aulas concluídas
                </span>
                <input
                  type="number"
                  min={0}
                  value={editLessons}
                  onChange={(e) => setEditLessons(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#6B7280] dark:text-slate-400">
                  Sessões de estudo
                </span>
                <input
                  type="number"
                  min={0}
                  value={editSessions}
                  onChange={(e) => setEditSessions(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#6B7280] dark:text-slate-400">
                  Minutos estudados (vídeo + áudio)
                </span>
                <input
                  type="number"
                  min={0}
                  value={editMinutes}
                  onChange={(e) => setEditMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setEditingDate(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B7280] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveEditModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
              >
                <Edit3 className="w-3.5 h-3.5" /> Salvar Dia
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
