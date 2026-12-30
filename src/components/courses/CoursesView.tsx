import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FolderOpen,
  FolderPlus,
  FolderSync,
  GraduationCap,
  Headphones,
  LayoutGrid,
  Pencil,
  Play,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { CourseModule, CourseStage } from '../../types/course';
import { useCourses } from '../../context/CourseContext';
import { CourseModulesView } from './CourseModulesView';
import { CoursePlayerView } from './CoursePlayerView';
import { CourseMetricsView } from './CourseMetricsView';
import { formatDuration } from '../../utils/courseScanner';

interface CoursesViewProps {
  searchQuery: string;
}

type CourseSubView = 'modules' | 'player' | 'metrics' | 'favorites';

export const CoursesView: React.FC<CoursesViewProps> = ({ searchQuery }) => {
  const {
    courses,
    activeCourse,
    setActiveCourseId,
    connectionStatus,
    scanning,
    scanError,
    clearScanError,
    fsaSupported,
    localServerAvailable,
    linkCourseViaLocalServer,
    addCourseViaDirectoryPicker,
    addCourseViaFileList,
    reconnectCourse,
    rescanCourse,
    renameCourse,
    removeCourse,
    getLessonProgress,
    toggleLessonFavorite,
    getLastOpened,
    getCourseMetrics,
  } = useCourses();

  const [subView, setSubView] = useState<CourseSubView>('modules');
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [activePlayerTarget, setActivePlayerTarget] = useState<{
    stageId: string;
    moduleId: string;
    lessonId?: string;
    mode?: 'video' | 'dual' | 'materials';
  } | null>(null);

  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [relinkCourseId, setRelinkCourseId] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const triggerCompatibilityPicker = (courseIdToRelink?: string) => {
    setRelinkCourseId(courseIdToRelink);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await addCourseViaFileList(files, relinkCourseId);
    setRelinkCourseId(undefined);
    e.target.value = '';
  };

  const handleReconnect = async (courseId: string) => {
    const existing = courses.find((c) => c.id === courseId);
    if (localServerAvailable) {
      await linkCourseViaLocalServer({ courseId, name: existing?.name });
      return;
    }
    const status = connectionStatus[courseId];
    if (status === 'needs-permission') {
      const ok = await reconnectCourse(courseId);
      if (ok) return;
    }
    if (fsaSupported) {
      const ok = await addCourseViaDirectoryPicker(courseId);
      if (ok) return;
    }
    triggerCompatibilityPicker(courseId);
  };

  const handleAddCourse = async () => {
    if (localServerAvailable) {
      await linkCourseViaLocalServer();
      return;
    }
    if (fsaSupported) {
      await addCourseViaDirectoryPicker();
      return;
    }
    triggerCompatibilityPicker();
  };

  const handleOpenModule = (
    stage: CourseStage,
    mod: CourseModule,
    mode: 'video' | 'dual' | 'materials' = 'video',
    lessonId?: string
  ) => {
    setActivePlayerTarget({
      stageId: stage.id,
      moduleId: mod.id,
      lessonId,
      mode,
    });
    setSubView('player');
  };

  const activeMetrics = useMemo(
    () => (activeCourse ? getCourseMetrics(activeCourse) : null),
    [activeCourse, getCourseMetrics]
  );

  // Resolve current player stage & module
  const resolvedPlayerContext = useMemo(() => {
    if (!activeCourse) return null;
    const target = activePlayerTarget || getLastOpened(activeCourse.id);
    if (target) {
      const stage = activeCourse.stages.find((s) => s.id === target.stageId);
      const mod = stage?.modules.find((m) => m.id === target.moduleId);
      if (stage && mod) {
        return {
          stage,
          mod,
          lessonId: target.lessonId,
          mode: target.mode || 'video',
        };
      }
    }
    const firstStage = activeCourse.stages[0];
    const firstMod = firstStage?.modules[0];
    if (firstStage && firstMod) {
      return { stage: firstStage, mod: firstMod, lessonId: undefined, mode: 'video' as const };
    }
    return null;
  }, [activeCourse, activePlayerTarget, getLastOpened]);

  // Last opened lesson details for Resume Card
  const resumeInfo = useMemo(() => {
    if (!activeCourse) return null;
    const last = getLastOpened(activeCourse.id);
    if (!last) return null;
    const stage = activeCourse.stages.find((s) => s.id === last.stageId);
    const mod = stage?.modules.find((m) => m.id === last.moduleId);
    if (!stage || !mod) return null;
    const lesson =
      (last.lessonId && mod.lessons.find((l) => l.id === last.lessonId)) || mod.lessons[0];
    const prog = lesson ? getLessonProgress(lesson.id) : null;
    return { stage, mod, lesson, prog, mode: last.mode || 'video' };
  }, [activeCourse, getLastOpened, getLessonProgress]);

  // Favorite lessons across active course
  const favoriteLessons = useMemo(() => {
    if (!activeCourse) return [];
    const list: { stage: CourseStage; mod: CourseModule; lesson: CourseModule['lessons'][number] }[] =
      [];
    for (const stage of activeCourse.stages) {
      for (const mod of stage.modules) {
        for (const lesson of mod.lessons) {
          if (getLessonProgress(lesson.id).favorite) {
            list.push({ stage, mod, lesson });
          }
        }
      }
    }
    return list;
  }, [activeCourse, getLessonProgress]);

  const hiddenFolderInput = (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      // @ts-expect-error webkitdirectory is supported by modern browsers for folder selection
      webkitdirectory=""
      directory=""
      onChange={handleFileInputChange}
      className="hidden"
    />
  );

  // EMPTY STATE (NO COURSES ADDED YET)
  if (!activeCourse) {
    return (
      <div className="space-y-6">
        {hiddenFolderInput}

        {scanError && (
          <div className="flex items-start justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
            <button type="button" onClick={clearScanError}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* RoadFlow Hero Onboarding Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-600 to-brand-500 p-6 sm:p-8 text-white shadow-cardHover">
          <svg
            className="absolute right-8 -top-4 w-44 h-44 text-white/10 pointer-events-none"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 2C12.7 7.5 16.5 11.3 22 12C16.5 12.7 12.7 16.5 12 22C11.3 16.5 7.5 12.7 2 12C7.5 11.3 11.3 7.5 12 2Z" />
          </svg>

          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white/85">
              <GraduationCap className="w-4 h-4" /> Cursos Locais · 100% Offline no Navegador
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Conecte a pasta do seu curso CIMV 5.0 direto no RoadFlow
            </h1>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
              Mapeie automaticamente Etapas, Módulos, videoaulas, PDFs e áudios direto do seu
              computador — sem enviar nenhum arquivo para a internet. Todo o progresso, tempo de
              estudo e desempenho alimentam as métricas e o Heatmap do RoadFlow.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {(localServerAvailable || fsaSupported) && (
                <button
                  type="button"
                  disabled={scanning}
                  onClick={handleAddCourse}
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#111827] hover:bg-black text-white text-xs sm:text-sm font-bold shadow-md transition-transform active:scale-95 disabled:opacity-60"
                >
                  <FolderPlus className="w-4 h-4" />
                  {scanning
                    ? 'Mapeando pasta...'
                    : localServerAvailable
                    ? 'Vincular Pasta do Curso (Permanente)'
                    : 'Selecionar Pasta do Curso'}
                </button>
              )}

              <button
                type="button"
                disabled={scanning}
                onClick={() => triggerCompatibilityPicker()}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-semibold backdrop-blur-xs transition-colors disabled:opacity-60"
              >
                <FolderOpen className="w-4 h-4" />
                {localServerAvailable || fsaSupported
                  ? 'Modo Compatibilidade (Navegador)'
                  : 'Selecionar Pasta do Curso'}
              </button>
            </div>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: <LayoutGrid className="w-5 h-5 text-brand-600" />,
              title: 'Mapeamento Inteligente',
              desc: 'Organiza automaticamente Etapas (ex.: 01 - Fundação), Módulos, aulas, materiais e áudios em ordem natural.',
            },
            {
              icon: <Play className="w-5 h-5 text-indigo-600" />,
              title: 'Player com Retomada',
              desc: 'Velocidade ajustável (0.75x a 2x), retomada do minuto exato, auto-conclusão, favoritos e anotações por aula.',
            },
            {
              icon: <BookOpen className="w-5 h-5 text-amber-600" />,
              title: 'Modo Dual (Texto + Áudio)',
              desc: 'Leia o PDF linha a linha enquanto ouve a narração na mesma tela, com salto de ±5s e Loop para shadowing.',
            },
            {
              icon: <Activity className="w-5 h-5 text-emerald-600" />,
              title: 'Métricas & Playlist Global',
              desc: 'Painel de desempenho por etapa, ritmo semanal, previsão de conclusão e player de áudio fixo em todo o RoadFlow.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-2.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 flex items-center justify-center">
                {feat.icon}
              </div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">{feat.title}</h3>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 leading-relaxed">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const connStatus = connectionStatus[activeCourse.id] || 'needs-reselect';

  return (
    <div className="space-y-5">
      {hiddenFolderInput}

      {scanError && (
        <div className="flex items-start justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{scanError}</span>
          </div>
          <button type="button" onClick={clearScanError}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Course Selector & Folder Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {courses.map((c) => {
            const active = c.id === activeCourse.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveCourseId(c.id);
                  setSelectedStageId(null);
                  setActivePlayerTarget(null);
                  setSubView('modules');
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-white dark:bg-[#171422] text-[#4B5563] dark:text-slate-300 border border-borderSubtle dark:border-slate-800 hover:border-brand-300'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Connection status badge / button */}
          {connStatus === 'connected' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {activeCourse.sourceType === 'local-server'
                ? 'Pasta Conectada (Permanente)'
                : 'Pasta Conectada'}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => handleReconnect(activeCourse.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <FolderSync className="w-3.5 h-3.5" />
              {localServerAvailable ? 'Vincular Permanentemente' : 'Reconectar Pasta'}
            </button>
          )}

          {(activeCourse.sourceType === 'local-server' || activeCourse.sourceType === 'fsa') && (
            <button
              type="button"
              disabled={scanning}
              onClick={() => rescanCourse(activeCourse.id)}
              title="Reescanear pasta para novos arquivos"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#171422] border border-borderSubtle dark:border-slate-700 text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:border-brand-400 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              Reescanear
            </button>
          )}

          <button
            type="button"
            disabled={scanning}
            onClick={handleAddCourse}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
          >
            <FolderPlus className="w-3.5 h-3.5" /> Adicionar Pasta
          </button>
        </div>
      </div>

      {/* Course Header Card */}
      <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">
                CURSO LOCAL
              </span>
              {activeMetrics && (
                <span className="text-xs font-semibold text-brand-600 dark:text-brand-300">
                  {activeMetrics.completedLessons}/{activeMetrics.totalLessons} aulas (
                  {activeMetrics.percent}%) · {activeCourse.stages.length} etapas
                </span>
              )}
            </div>

            {renaming ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  renameCourse(activeCourse.id, renameValue);
                  setRenaming(false);
                }}
                className="flex items-center gap-2 mt-1 max-w-md"
              >
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  className="flex-1 rounded-xl border border-brand-400 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-1.5 text-sm font-bold text-[#111827] dark:text-white"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setRenaming(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancelar
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#111827] dark:text-white truncate">
                  {activeCourse.name}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setRenameValue(activeCourse.name);
                    setRenaming(true);
                  }}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Renomear curso"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Remover "${activeCourse.name}" do RoadFlow? Seus arquivos no computador não serão apagados.`
                      )
                    ) {
                      removeCourse(activeCourse.id);
                    }
                  }}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Remover curso do RoadFlow"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">
              Pasta: <code className="font-mono">{activeCourse.folderName}</code> ·{' '}
              {activeCourse.totalAudios} áudios · {activeCourse.totalMaterials} materiais de apoio
            </p>
          </div>

          {/* Sub-view Switcher */}
          <div className="inline-flex flex-wrap rounded-xl bg-[#F5F6FA] dark:bg-slate-800 p-1 text-xs">
            {(
              [
                ['modules', 'Módulos', <LayoutGrid key="m" className="w-3.5 h-3.5" />],
                ['player', 'Estudo / Player', <Play key="p" className="w-3.5 h-3.5" />],
                ['metrics', 'Desempenho & Heatmap', <Activity key="a" className="w-3.5 h-3.5" />],
                [
                  'favorites',
                  `Favoritos (${favoriteLessons.length})`,
                  <Star key="f" className="w-3.5 h-3.5" />,
                ],
              ] as [CourseSubView, string, React.ReactNode][]
            ).map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubView(key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  subView === key
                    ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {icon}
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Overall Course Progress Bar + Resume CTA */}
        {activeMetrics && (
          <div className="pt-3 border-t border-borderSubtle dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[220px]">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                <span className="text-[#6B7280] dark:text-slate-400">
                  Progresso total do curso
                </span>
                <span className="font-extrabold text-brand-600 dark:text-brand-300">
                  {activeMetrics.percent}% ({activeMetrics.completedModules}/
                  {activeMetrics.totalModules} módulos)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${activeMetrics.percent}%` }}
                />
              </div>
            </div>

            {resumeInfo && subView !== 'player' && (
              <button
                type="button"
                onClick={() =>
                  handleOpenModule(
                    resumeInfo.stage,
                    resumeInfo.mod,
                    resumeInfo.mode,
                    resumeInfo.lesson?.id
                  )
                }
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 dark:bg-brand-900/40 dark:hover:bg-brand-900/60 text-brand-700 dark:text-brand-200 text-xs font-bold transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <div className="text-left">
                  <p className="leading-tight">Continuar de onde parou</p>
                  <p className="text-[10px] font-medium opacity-80 truncate max-w-[220px]">
                    {resumeInfo.mod.name}
                    {resumeInfo.lesson ? ` · ${resumeInfo.lesson.displayName}` : ''}
                    {resumeInfo.prog && resumeInfo.prog.lastPositionSec > 5
                      ? ` (${formatDuration(resumeInfo.prog.lastPositionSec)})`
                      : ''}
                  </p>
                </div>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ACTIVE SUB-VIEW */}
      {subView === 'modules' && (
        <CourseModulesView
          course={activeCourse}
          selectedStageId={selectedStageId}
          onSelectStageId={setSelectedStageId}
          searchQuery={searchQuery}
          onOpenModule={(stage, mod, mode) => handleOpenModule(stage, mod, mode)}
        />
      )}

      {subView === 'player' && resolvedPlayerContext && (
        <CoursePlayerView
          course={activeCourse}
          stage={resolvedPlayerContext.stage}
          mod={resolvedPlayerContext.mod}
          initialLessonId={resolvedPlayerContext.lessonId}
          initialMode={resolvedPlayerContext.mode}
          onBackToModules={() => setSubView('modules')}
          onRequestReconnect={() => handleReconnect(activeCourse.id)}
        />
      )}

      {subView === 'metrics' && (
        <CourseMetricsView
          course={activeCourse}
          onJumpToStage={(stageId) => {
            setSelectedStageId(stageId);
            setSubView('modules');
          }}
          onOpenModule={(stage, mod) => handleOpenModule(stage, mod, 'video')}
        />
      )}

      {subView === 'favorites' && (
        <div className="bg-white dark:bg-[#171422] rounded-2xl p-5 shadow-card border border-borderSubtle dark:border-slate-800/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-current" /> Aulas Favoritas (
                {favoriteLessons.length})
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-slate-400">
                Aulas marcadas com estrela para revisão rápida.
              </p>
            </div>
          </div>

          {favoriteLessons.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Headphones className="w-8 h-8 text-[#9CA3AF] mx-auto" />
              <p className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                Nenhuma aula favoritada ainda.
              </p>
              <p className="text-[11px] text-[#9CA3AF]">
                Clique no ícone de estrela dentro de qualquer módulo para salvar aulas importantes
                aqui.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-borderSubtle/60 dark:divide-slate-800/60">
              {favoriteLessons.map(({ stage, mod, lesson }) => {
                const prog = getLessonProgress(lesson.id);
                return (
                  <div
                    key={lesson.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div
                      onClick={() => handleOpenModule(stage, mod, 'video', lesson.id)}
                      className="cursor-pointer min-w-0 flex-1"
                    >
                      <p className="text-sm font-bold text-[#111827] dark:text-white hover:text-brand-600 truncate">
                        {lesson.displayName}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-slate-400">
                        {stage.name} · {mod.name}
                        {prog.completed ? ' · Concluída' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleLessonFavorite(lesson.id)}
                        className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                        title="Remover dos favoritos"
                      >
                        <Star className="w-4 h-4 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenModule(stage, mod, 'video', lesson.id)}
                        className="px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 text-xs font-bold"
                      >
                        Assistir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
