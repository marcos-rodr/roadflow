import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Headphones,
  ListMusic,
  Play,
  Sparkles,
} from 'lucide-react';
import type { CourseModule, CourseStage, LocalCourse } from '../../types/course';
import { useCourses } from '../../context/CourseContext';

interface CourseModulesViewProps {
  course: LocalCourse;
  selectedStageId: string | null;
  onSelectStageId: (stageId: string | null) => void;
  searchQuery: string;
  onOpenModule: (stage: CourseStage, mod: CourseModule, initialMode?: 'video' | 'dual' | 'materials') => void;
}

type ModuleFilter = 'all' | 'in_progress' | 'completed' | 'pending';

export const CourseModulesView: React.FC<CourseModulesViewProps> = ({
  course,
  selectedStageId,
  onSelectStageId,
  searchQuery,
  onOpenModule,
}) => {
  const { getModuleStats, getStageStats, enqueueModuleAudios } = useCourses();
  const [statusFilter, setStatusFilter] = useState<ModuleFilter>('all');

  const activeStage = useMemo(() => {
    if (!selectedStageId) return null;
    return course.stages.find((s) => s.id === selectedStageId) || null;
  }, [course.stages, selectedStageId]);

  const stagesToRender = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sourceStages = activeStage ? [activeStage] : course.stages;

    return sourceStages
      .map((stage) => {
        const modules = stage.modules.filter((mod) => {
          const st = getModuleStats(mod);
          if (statusFilter === 'completed' && !(st.total > 0 && st.completed === st.total)) {
            return false;
          }
          if (statusFilter === 'in_progress' && !(st.completed > 0 && st.completed < st.total)) {
            return false;
          }
          if (statusFilter === 'pending' && st.completed > 0) {
            return false;
          }

          if (q) {
            const matchStage = stage.name.toLowerCase().includes(q);
            const matchMod = mod.name.toLowerCase().includes(q);
            const matchLesson = mod.lessons.some((l) => l.displayName.toLowerCase().includes(q));
            const matchMat = mod.materials.some((m) => m.displayName.toLowerCase().includes(q));
            const matchAudio = mod.audios.some((a) => a.displayName.toLowerCase().includes(q));
            return matchStage || matchMod || matchLesson || matchMat || matchAudio;
          }
          return true;
        });
        return { stage, modules };
      })
      .filter((entry) => entry.modules.length > 0);
  }, [activeStage, course.stages, getModuleStats, searchQuery, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Stages Backbone (RoadFlow Style) */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#111827] dark:text-white">
              Etapas do Curso ({course.stages.length})
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Filtre os módulos por etapa ou visualize o curso completo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'Todos'],
                ['in_progress', 'Em andamento'],
                ['pending', 'Pendentes'],
                ['completed', 'Concluídos'],
              ] as [ModuleFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  statusFilter === key
                    ? 'bg-brand-600 text-white'
                    : 'bg-[#F5F6FA] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300 hover:text-brand-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectStageId(null)}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
              selectedStageId === null
                ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                : 'bg-[#F5F6FA] dark:bg-slate-800/70 text-[#111827] dark:text-slate-200 border-borderSubtle dark:border-slate-700 hover:border-brand-400'
            }`}
          >
            Todas as Etapas
          </button>

          {course.stages.map((stage) => {
            const st = getStageStats(stage);
            const isSelected = selectedStageId === stage.id;
            const isDone = st.total > 0 && st.completed === st.total;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onSelectStageId(isSelected ? null : stage.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 ${
                  isSelected
                    ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-[#F5F6FA] dark:bg-slate-800/70 text-[#111827] dark:text-slate-200 border-borderSubtle dark:border-slate-700 hover:border-brand-400'
                }`}
              >
                <span className="truncate max-w-[200px]">{stage.name}</span>
                {st.total > 0 && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white/80 dark:bg-slate-900/50 text-[#6B7280] dark:text-slate-300'
                    }`}
                  >
                    {st.completed}/{st.total}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Modules Grid grouped by Stage */}
      {stagesToRender.length === 0 ? (
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-10 text-center shadow-card border border-borderSubtle dark:border-slate-800/80">
          <p className="text-sm font-semibold text-[#6B7280] dark:text-slate-400">
            Nenhum módulo encontrado com os filtros atuais.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {stagesToRender.map(({ stage, modules }) => {
            const st = getStageStats(stage);
            return (
              <div key={stage.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-xl bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 text-xs font-extrabold flex items-center justify-center">
                      {stage.order}
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#111827] dark:text-white">
                        {stage.name}
                      </h3>
                      <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                        {st.completedModules}/{st.totalModules} módulos concluídos · {st.completed}/{st.total} aulas ({st.percent}%)
                      </p>
                    </div>
                  </div>
                  <div className="w-32 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${st.percent}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {modules.map((mod) => {
                    const ms = getModuleStats(mod);
                    const isDone = ms.total > 0 && ms.completed === ms.total;
                    const hasDual =
                      mod.audios.length > 0 &&
                      mod.materials.some((m) => m.kind === 'pdf' || m.kind === 'document');

                    return (
                      <div
                        key={mod.id}
                        onClick={() => onOpenModule(stage, mod, 'video')}
                        className="group cursor-pointer bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80 hover:shadow-cardHover hover:border-brand-300 dark:hover:border-brand-700 transition-all flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 transition-colors ${
                                  isDone
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200 group-hover:bg-brand-600 group-hover:text-white'
                                }`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="w-4 h-4" />
                                ) : (
                                  String(mod.order).padStart(2, '0')
                                )}
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-sm font-bold text-[#111827] dark:text-white truncate group-hover:text-brand-600 dark:group-hover:text-brand-300">
                                  {mod.name}
                                </h4>
                                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                                  {ms.completed} de {ms.total} concluídas
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-extrabold shrink-0 ${
                                isDone
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-brand-600 dark:text-brand-300'
                              }`}
                            >
                              {ms.percent}%
                            </span>
                          </div>

                          {/* Media Badges */}
                          <div className="flex flex-wrap items-center gap-1.5 mb-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
                              <Play className="w-2.5 h-2.5 fill-current" />
                              {mod.lessons.length} {mod.lessons.length === 1 ? 'aula' : 'aulas'}
                            </span>
                            {mod.materials.length > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                                <FileText className="w-2.5 h-2.5" />
                                {mod.materials.length} mat.
                              </span>
                            )}
                            {mod.audios.length > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                                <Headphones className="w-2.5 h-2.5" />
                                {mod.audios.length} áud.
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isDone ? 'bg-emerald-500' : 'bg-brand-600'
                              }`}
                              style={{ width: `${ms.percent}%` }}
                            />
                          </div>

                          {(hasDual || mod.audios.length > 0) && (
                            <div
                              className="flex items-center gap-1.5 pt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {hasDual && (
                                <button
                                  type="button"
                                  onClick={() => onOpenModule(stage, mod, 'dual')}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-900/40 text-[10px] font-bold text-[#4B5563] dark:text-slate-300 hover:text-brand-700 dark:hover:text-brand-200 transition-colors"
                                  title="Abrir Modo Texto + Áudio"
                                >
                                  <BookOpen className="w-3 h-3" /> Modo Dual
                                </button>
                              )}
                              {mod.audios.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    enqueueModuleAudios(course.id, stage.name, mod, true)
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-900/40 text-[10px] font-bold text-[#4B5563] dark:text-slate-300 hover:text-brand-700 dark:hover:text-brand-200 transition-colors"
                                  title="Tocar áudios do módulo na fila global"
                                >
                                  <ListMusic className="w-3 h-3" /> Ouvir Fila
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Tip */}
      <div className="theme-callout flex items-start gap-2.5 text-xs leading-relaxed px-4 py-3 rounded-2xl">
        <Sparkles className="w-4 h-4 theme-callout-icon shrink-0 mt-0.5" />
        <span>
          <strong>Dica de estudo:</strong> módulos com PDF e áudio liberam automaticamente o{' '}
          <strong>Modo Dual (Texto + Áudio)</strong> para leitura acompanhada com controle de
          velocidade e repetição em loop.
        </span>
      </div>
    </div>
  );
};
