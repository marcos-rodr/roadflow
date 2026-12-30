import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderSync,
  Headphones,
  ListMusic,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  Search,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type { CourseFileEntry, CourseModule, CourseStage, LocalCourse } from '../../types/course';
import { useCourses } from '../../context/CourseContext';
import { formatDuration, formatFileSize } from '../../utils/courseScanner';
import { safeRevokeObjectUrl } from '../../utils/localCourseServer';

interface CoursePlayerViewProps {
  course: LocalCourse;
  stage: CourseStage;
  mod: CourseModule;
  initialLessonId?: string;
  initialMode?: 'video' | 'dual' | 'materials';
  onBackToModules: () => void;
  onRequestReconnect: () => void;
}

type SideTab = 'aulas' | 'materiais' | 'dual' | 'fila';
const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

export const CoursePlayerView: React.FC<CoursePlayerViewProps> = ({
  course,
  stage,
  mod,
  initialLessonId,
  initialMode = 'video',
  onBackToModules,
  onRequestReconnect,
}) => {
  const {
    connectionStatus,
    getLessonProgress,
    toggleLessonCompleted,
    toggleLessonFavorite,
    updateLessonPosition,
    updateLessonNotes,
    recordStudyMinutes,
    setLastOpened,
    playbackRate,
    setPlaybackRate,
    getModuleStats,
    resolveFileUrl,
    audioState,
    playAudioItem,
    enqueueAudioItem,
    enqueueModuleAudios,
    selectQueueIndex,
    removeQueueIndex,
    clearAudioQueue,
  } = useCourses();

  const [mainMode, setMainMode] = useState<'video' | 'dual' | 'materials'>(initialMode);
  const [sideTab, setSideTab] = useState<SideTab>(
    initialMode === 'dual' ? 'dual' : initialMode === 'materials' ? 'materiais' : 'aulas'
  );
  const [playlistSearch, setPlaylistSearch] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [autoComplete, setAutoComplete] = useState(true);

  const [activeLessonId, setActiveLessonId] = useState<string | undefined>(() => {
    if (initialLessonId && mod.lessons.some((l) => l.id === initialLessonId)) {
      return initialLessonId;
    }
    const firstPending = mod.lessons.find((l) => !getLessonProgress(l.id).completed);
    return firstPending?.id || mod.lessons[0]?.id;
  });

  // Update when module changes
  useEffect(() => {
    setMainMode(initialMode);
    setSideTab(
      initialMode === 'dual' ? 'dual' : initialMode === 'materials' ? 'materiais' : 'aulas'
    );
    if (initialLessonId && mod.lessons.some((l) => l.id === initialLessonId)) {
      setActiveLessonId(initialLessonId);
    } else {
      const firstPending = mod.lessons.find((l) => !getLessonProgress(l.id).completed);
      setActiveLessonId(firstPending?.id || mod.lessons[0]?.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod.id, initialLessonId, initialMode]);

  const activeLesson = useMemo(
    () => mod.lessons.find((l) => l.id === activeLessonId) || mod.lessons[0] || null,
    [mod.lessons, activeLessonId]
  );

  const activeLessonIndex = useMemo(
    () => (activeLesson ? mod.lessons.findIndex((l) => l.id === activeLesson.id) : -1),
    [mod.lessons, activeLesson]
  );

  const lessonProg = activeLesson ? getLessonProgress(activeLesson.id) : null;
  const modStats = getModuleStats(mod);
  const isConnected = connectionStatus[course.id] === 'connected';

  // Persist lastOpened
  useEffect(() => {
    setLastOpened(course.id, {
      stageId: stage.id,
      moduleId: mod.id,
      lessonId: activeLesson?.id,
      mode: mainMode,
    });
  }, [course.id, stage.id, mod.id, activeLesson?.id, mainMode, setLastOpened]);

  // --- VIDEO / LESSON OBJECT URL ---
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaMissing, setMediaMissing] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioLessonRef = useRef<HTMLAudioElement | null>(null);
  const watchedSecRef = useRef<number>(0);
  const lastSavedSecRef = useRef<number>(0);
  const restoredForLessonRef = useRef<string | null>(null);

  useEffect(() => {
    if (mainMode !== 'video' || !activeLesson) {
      setMediaUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setMediaLoading(true);
    setMediaMissing(false);
    restoredForLessonRef.current = null;

    (async () => {
      const url = await resolveFileUrl(course.id, activeLesson.relativePath);
      if (cancelled) {
        safeRevokeObjectUrl(url);
        return;
      }
      setMediaLoading(false);
      if (!url) {
        setMediaUrl(null);
        setMediaMissing(true);
        return;
      }
      createdUrl = url;
      setMediaUrl(url);
    })();

    return () => {
      cancelled = true;
      safeRevokeObjectUrl(createdUrl);
    };
  }, [course.id, activeLesson, mainMode, resolveFileUrl, isConnected]);

  // Sync playbackRate to HTML5 media element
  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = playbackRate;
    if (audioLessonRef.current) audioLessonRef.current.playbackRate = playbackRate;
  }, [playbackRate, mediaUrl]);

  const handleMediaLoadedMetadata = (el: HTMLMediaElement) => {
    el.playbackRate = playbackRate;
    if (!activeLesson) return;
    if (restoredForLessonRef.current === activeLesson.id) return;
    restoredForLessonRef.current = activeLesson.id;

    const prog = getLessonProgress(activeLesson.id);
    if (
      prog.lastPositionSec > 5 &&
      Number.isFinite(el.duration) &&
      prog.lastPositionSec < el.duration - 5
    ) {
      el.currentTime = prog.lastPositionSec;
    }
    if (Number.isFinite(el.duration) && el.duration > 0) {
      updateLessonPosition(activeLesson.id, el.currentTime || prog.lastPositionSec, el.duration);
    }
  };

  const handleMediaTimeUpdate = (el: HTMLMediaElement) => {
    if (!activeLesson) return;
    const cur = el.currentTime || 0;
    const dur = el.duration || 0;

    if (Math.abs(cur - lastSavedSecRef.current) >= 5) {
      lastSavedSecRef.current = cur;
      updateLessonPosition(activeLesson.id, cur, dur);
    }

    if (autoComplete && dur > 30 && cur / dur >= 0.9) {
      const prog = getLessonProgress(activeLesson.id);
      if (!prog.completed) {
        toggleLessonCompleted(course.id, activeLesson.id, true);
      }
    }
  };

  // Track real watch time while video/audio lesson is playing
  useEffect(() => {
    if (mainMode !== 'video' || !activeLesson) return;
    const id = window.setInterval(() => {
      const el = videoRef.current || audioLessonRef.current;
      if (el && !el.paused && !el.ended) {
        watchedSecRef.current += 5;
        if (watchedSecRef.current >= 60) {
          const mins = Math.floor(watchedSecRef.current / 60);
          watchedSecRef.current = watchedSecRef.current % 60;
          recordStudyMinutes(course.id, mins, activeLesson.id);
        }
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [mainMode, activeLesson, course.id, recordStudyMinutes]);

  const skipMedia = (delta: number) => {
    const el = videoRef.current || audioLessonRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.currentTime + delta, el.duration || el.currentTime + delta));
  };

  // --- DUAL MODE (PDF / TEXTO + ÁUDIO) ---
  const readableDocs = useMemo(
    () => mod.materials.filter((m) => m.kind === 'pdf' || m.kind === 'document' || m.kind === 'image'),
    [mod.materials]
  );
  const [dualDocId, setDualDocId] = useState<string>(readableDocs[0]?.id || '');
  const [dualAudioId, setDualAudioId] = useState<string>(mod.audios[0]?.id || '');
  const [dualDocUrl, setDualDocUrl] = useState<string | null>(null);
  const [dualDocText, setDualDocText] = useState<string | null>(null);
  const [dualAudioUrl, setDualAudioUrl] = useState<string | null>(null);
  const [dualAudioLoop, setDualAudioLoop] = useState(false);
  const [dualAudioRate, setDualAudioRate] = useState(1);
  const dualAudioRef = useRef<HTMLAudioElement | null>(null);
  const dualListenedSecRef = useRef<number>(0);

  useEffect(() => {
    setDualDocId(readableDocs[0]?.id || '');
    setDualAudioId(mod.audios[0]?.id || '');
  }, [mod.id, readableDocs, mod.audios]);

  const selectedDualDoc = useMemo(
    () => readableDocs.find((d) => d.id === dualDocId) || readableDocs[0] || null,
    [readableDocs, dualDocId]
  );
  const selectedDualAudio = useMemo(
    () => mod.audios.find((a) => a.id === dualAudioId) || mod.audios[0] || null,
    [mod.audios, dualAudioId]
  );

  // Resolve Dual Doc
  useEffect(() => {
    if (mainMode !== 'dual' || !selectedDualDoc) {
      setDualDocUrl(null);
      setDualDocText(null);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    (async () => {
      const url = await resolveFileUrl(course.id, selectedDualDoc.relativePath);
      if (cancelled) {
        safeRevokeObjectUrl(url);
        return;
      }
      createdUrl = url;
      setDualDocUrl(url);
      if (url && ['txt', 'md', 'srt', 'vtt'].includes(selectedDualDoc.ext)) {
        try {
          const resp = await fetch(url);
          const txt = await resp.text();
          if (!cancelled) setDualDocText(txt);
        } catch {
          if (!cancelled) setDualDocText(null);
        }
      } else {
        setDualDocText(null);
      }
    })();
    return () => {
      cancelled = true;
      safeRevokeObjectUrl(createdUrl);
    };
  }, [course.id, selectedDualDoc, mainMode, resolveFileUrl, isConnected]);

  // Resolve Dual Audio
  useEffect(() => {
    if (mainMode !== 'dual' || !selectedDualAudio) {
      setDualAudioUrl(null);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    (async () => {
      const url = await resolveFileUrl(course.id, selectedDualAudio.relativePath);
      if (cancelled) {
        safeRevokeObjectUrl(url);
        return;
      }
      createdUrl = url;
      setDualAudioUrl(url);
    })();
    return () => {
      cancelled = true;
      safeRevokeObjectUrl(createdUrl);
    };
  }, [course.id, selectedDualAudio, mainMode, resolveFileUrl, isConnected]);

  useEffect(() => {
    if (dualAudioRef.current) {
      dualAudioRef.current.playbackRate = dualAudioRate;
      dualAudioRef.current.loop = dualAudioLoop;
    }
  }, [dualAudioRate, dualAudioLoop, dualAudioUrl]);

  // Track listening minutes in Dual Mode
  useEffect(() => {
    if (mainMode !== 'dual') return;
    const id = window.setInterval(() => {
      const el = dualAudioRef.current;
      if (el && !el.paused && !el.ended) {
        dualListenedSecRef.current += 5;
        if (dualListenedSecRef.current >= 60) {
          const mins = Math.floor(dualListenedSecRef.current / 60);
          dualListenedSecRef.current = dualListenedSecRef.current % 60;
          recordStudyMinutes(course.id, mins);
        }
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [mainMode, course.id, recordStudyMinutes]);

  // --- MATERIALS PREVIEW ---
  const [previewMaterial, setPreviewMaterial] = useState<CourseFileEntry | null>(
    mod.materials[0] || null
  );
  const [previewMatUrl, setPreviewMatUrl] = useState<string | null>(null);
  const [previewMatText, setPreviewMatText] = useState<string | null>(null);

  useEffect(() => {
    setPreviewMaterial(mod.materials[0] || null);
  }, [mod.id, mod.materials]);

  useEffect(() => {
    if (mainMode !== 'materials' || !previewMaterial) {
      setPreviewMatUrl(null);
      setPreviewMatText(null);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    (async () => {
      const url = await resolveFileUrl(course.id, previewMaterial.relativePath);
      if (cancelled) {
        safeRevokeObjectUrl(url);
        return;
      }
      createdUrl = url;
      setPreviewMatUrl(url);
      if (url && ['txt', 'md', 'srt', 'vtt'].includes(previewMaterial.ext)) {
        try {
          const resp = await fetch(url);
          const txt = await resp.text();
          if (!cancelled) setPreviewMatText(txt);
        } catch {
          if (!cancelled) setPreviewMatText(null);
        }
      } else {
        setPreviewMatText(null);
      }
    })();
    return () => {
      cancelled = true;
      safeRevokeObjectUrl(createdUrl);
    };
  }, [course.id, previewMaterial, mainMode, resolveFileUrl, isConnected]);

  // Filtered playlist items
  const q = playlistSearch.trim().toLowerCase();
  const filteredLessons = useMemo(
    () =>
      mod.lessons.filter((l) => !q || l.displayName.toLowerCase().includes(q)),
    [mod.lessons, q]
  );
  const filteredMaterials = useMemo(
    () =>
      mod.materials.filter((m) => !q || m.displayName.toLowerCase().includes(q)),
    [mod.materials, q]
  );
  const filteredAudios = useMemo(
    () =>
      mod.audios.filter((a) => !q || a.displayName.toLowerCase().includes(q)),
    [mod.audios, q]
  );

  const openMaterialInNewTab = async (file: CourseFileEntry) => {
    const url = await resolveFileUrl(course.id, file.relativePath);
    if (!url) {
      onRequestReconnect();
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#171422] rounded-2xl px-4 py-3 shadow-card border border-borderSubtle dark:border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToModules}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-900/40 text-xs font-bold text-[#4B5563] dark:text-slate-200 hover:text-brand-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Módulos
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 truncate">
              {stage.name}
            </p>
            <h3 className="text-sm font-extrabold text-[#111827] dark:text-white truncate">
              {mod.name}
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
            {modStats.completed}/{modStats.total} concluídas ({modStats.percent}%)
          </span>

          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl bg-[#F5F6FA] dark:bg-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMainMode('video');
                setSideTab('aulas');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                mainMode === 'video'
                  ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-400'
              }`}
            >
              <Play className="w-3 h-3" /> Aulas
            </button>
            <button
              type="button"
              onClick={() => {
                setMainMode('dual');
                setSideTab('dual');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                mainMode === 'dual'
                  ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-400'
              }`}
            >
              <BookOpen className="w-3 h-3" /> Modo Dual
            </button>
            <button
              type="button"
              onClick={() => {
                setMainMode('materials');
                setSideTab('materiais');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                mainMode === 'materials'
                  ? 'bg-white dark:bg-slate-700 text-brand-600 dark:text-brand-300 shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-400'
              }`}
            >
              <FileText className="w-3 h-3" /> Materiais
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT MAIN STAGE (8 cols on XL) */}
        <div className="xl:col-span-8 space-y-4">
          {/* MODE 1: VIDEO / AUDIO LESSON */}
          {mainMode === 'video' && (
            <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 sm:p-5 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-4">
              {!activeLesson ? (
                <div className="py-16 text-center space-y-2">
                  <p className="text-sm font-bold text-[#111827] dark:text-white">
                    Este módulo não possui aulas em vídeo.
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    Explore a aba <strong>Materiais</strong> ou <strong>Modo Dual</strong> para
                    acessar os PDFs e áudios disponíveis.
                  </p>
                </div>
              ) : (
                <>
                  {/* Video/Audio Frame */}
                  <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-800">
                    {mediaLoading ? (
                      <p className="text-xs font-semibold text-slate-300">Carregando mídia local...</p>
                    ) : mediaMissing || !mediaUrl ? (
                      <div className="p-6 text-center max-w-md space-y-3">
                        <FolderSync className="w-10 h-10 text-amber-400 mx-auto" />
                        <p className="text-sm font-bold text-white">
                          Pasta local desconectada
                        </p>
                        <p className="text-xs text-slate-300">
                          Por segurança do navegador, ao recarregar a página é necessário confirmar
                          novamente a permissão de leitura da pasta do curso.
                        </p>
                        <button
                          type="button"
                          onClick={onRequestReconnect}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm"
                        >
                          <FolderSync className="w-4 h-4" /> Reconectar Pasta Agora
                        </button>
                      </div>
                    ) : activeLesson.kind === 'video' ? (
                      <video
                        key={activeLesson.id}
                        ref={videoRef}
                        src={mediaUrl}
                        controls
                        className="w-full h-full object-contain"
                        onLoadedMetadata={(e) => handleMediaLoadedMetadata(e.currentTarget)}
                        onTimeUpdate={(e) => handleMediaTimeUpdate(e.currentTarget)}
                        onEnded={() => {
                          if (autoComplete) {
                            toggleLessonCompleted(course.id, activeLesson.id, true);
                          }
                        }}
                      />
                    ) : activeLesson.kind === 'audio' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-6 bg-gradient-to-br from-brand-950 to-slate-950">
                        <div className="w-16 h-16 rounded-2xl bg-brand-600/20 border border-brand-400/30 flex items-center justify-center text-brand-300">
                          <Headphones className="w-8 h-8" />
                        </div>
                        <p className="text-sm font-bold text-white text-center">
                          {activeLesson.displayName}
                        </p>
                        <audio
                          key={activeLesson.id}
                          ref={audioLessonRef}
                          src={mediaUrl}
                          controls
                          className="w-full max-w-md"
                          onLoadedMetadata={(e) => handleMediaLoadedMetadata(e.currentTarget)}
                          onTimeUpdate={(e) => handleMediaTimeUpdate(e.currentTarget)}
                          onEnded={() => {
                            if (autoComplete) {
                              toggleLessonCompleted(course.id, activeLesson.id, true);
                            }
                          }}
                        />
                      </div>
                    ) : (
                      <iframe
                        src={mediaUrl}
                        title={activeLesson.displayName}
                        className="w-full h-full bg-white"
                      />
                    )}
                  </div>

                  {/* Lesson Header + Quick Controls */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">
                          Aula {activeLessonIndex + 1} de {mod.lessons.length}
                        </span>
                        {lessonProg && lessonProg.watchedMinutes > 0 && (
                          <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            {lessonProg.watchedMinutes} min estudados
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#111827] dark:text-white leading-snug">
                        {activeLesson.displayName}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleLessonFavorite(activeLesson.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                          lessonProg?.favorite
                            ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-300'
                            : 'bg-[#F5F6FA] dark:bg-slate-800 border-transparent text-[#4B5563] dark:text-slate-300 hover:border-amber-300'
                        }`}
                      >
                        <Star
                          className="w-3.5 h-3.5"
                          fill={lessonProg?.favorite ? 'currentColor' : 'none'}
                        />
                        {lessonProg?.favorite ? 'Favorita' : 'Favoritar'}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleLessonCompleted(course.id, activeLesson.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                          lessonProg?.completed
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                            : 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {lessonProg?.completed ? 'Concluída' : 'Marcar como Concluída'}
                      </button>
                    </div>
                  </div>

                  {/* Playback Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-borderSubtle dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => skipMedia(-10)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:text-brand-600"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> -10s
                      </button>
                      <button
                        type="button"
                        onClick={() => skipMedia(10)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:text-brand-600"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> +10s
                      </button>

                      <div className="flex items-center gap-1 ml-1">
                        {PLAYBACK_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => setPlaybackRate(rate)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                              playbackRate === rate
                                ? 'bg-brand-600 text-white'
                                : 'bg-[#F5F6FA] dark:bg-slate-800 text-[#6B7280] dark:text-slate-400 hover:text-brand-600'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoComplete}
                          onChange={(e) => setAutoComplete(e.target.checked)}
                          className="accent-brand-600 rounded"
                        />
                        Auto-concluir (90%)
                      </label>

                      <button
                        type="button"
                        onClick={() => setShowNotes((s) => !s)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          showNotes || lessonProg?.notes
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200'
                            : 'bg-[#F5F6FA] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300'
                        }`}
                      >
                        <StickyNote className="w-3.5 h-3.5" /> Notas
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={activeLessonIndex <= 0}
                          onClick={() => setActiveLessonId(mod.lessons[activeLessonIndex - 1]?.id)}
                          className="p-1.5 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 text-[#4B5563] dark:text-slate-300 disabled:opacity-40 hover:text-brand-600"
                          title="Aula anterior"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={activeLessonIndex >= mod.lessons.length - 1}
                          onClick={() => setActiveLessonId(mod.lessons[activeLessonIndex + 1]?.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200 text-xs font-bold disabled:opacity-40 hover:bg-brand-100"
                        >
                          Próxima <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Lesson Notes */}
                  {showNotes && (
                    <div className="pt-3 border-t border-borderSubtle dark:border-slate-800">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-2">
                        Anotações da Aula (salvas automaticamente)
                      </label>
                      <textarea
                        rows={4}
                        value={lessonProg?.notes || ''}
                        onChange={(e) => updateLessonNotes(activeLesson.id, e.target.value)}
                        placeholder="Anote expressões em inglês, vocabulário, frases para mineração (Anki) ou dúvidas..."
                        className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* MODE 2: DUAL MODE (TEXTO + ÁUDIO) */}
          {mainMode === 'dual' && (
            <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 sm:p-5 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#111827] dark:text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-brand-600" /> Modo Dual — Texto + Áudio
                  </h3>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    Acompanhe o PDF/texto linha a linha enquanto escuta a narração na mesma tela.
                  </p>
                </div>
                {selectedDualDoc && dualDocUrl && (
                  <button
                    type="button"
                    onClick={() => openMaterialInNewTab(selectedDualDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:text-brand-600"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Abrir PDF em nova aba
                  </button>
                )}
              </div>

              {!isConnected && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Reconecte a pasta local para carregar os PDFs e áudios do Modo Dual.
                  </p>
                  <button
                    type="button"
                    onClick={onRequestReconnect}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold"
                  >
                    <FolderSync className="w-3.5 h-3.5" /> Reconectar
                  </button>
                </div>
              )}

              {/* Dual Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-1">
                    Documento / PDF ({readableDocs.length})
                  </label>
                  <select
                    value={selectedDualDoc?.id || ''}
                    onChange={(e) => setDualDocId(e.target.value)}
                    disabled={readableDocs.length === 0}
                    className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#111827] dark:text-white"
                  >
                    {readableDocs.length === 0 ? (
                      <option value="">Nenhum PDF ou texto neste módulo</option>
                    ) : (
                      readableDocs.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mb-1">
                    Áudio de Narração ({mod.audios.length})
                  </label>
                  <select
                    value={selectedDualAudio?.id || ''}
                    onChange={(e) => setDualAudioId(e.target.value)}
                    disabled={mod.audios.length === 0}
                    className="w-full rounded-xl border border-borderSubtle dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#111827] dark:text-white"
                  >
                    {mod.audios.length === 0 ? (
                      <option value="">Nenhum áudio neste módulo</option>
                    ) : (
                      mod.audios.map((aud) => (
                        <option key={aud.id} value={aud.id}>
                          {aud.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Document Viewer */}
              <div className="rounded-2xl overflow-hidden border border-borderSubtle dark:border-slate-800 bg-[#F5F6FA] dark:bg-slate-900 min-h-[480px] flex items-center justify-center">
                {!selectedDualDoc ? (
                  <p className="text-xs text-[#6B7280] dark:text-slate-400 p-6 text-center">
                    Este módulo não possui PDF ou arquivo de texto para visualização.
                  </p>
                ) : !dualDocUrl ? (
                  <p className="text-xs text-[#6B7280] dark:text-slate-400 p-6">
                    Aguardando acesso ao arquivo local...
                  </p>
                ) : selectedDualDoc.kind === 'pdf' ? (
                  <iframe
                    key={selectedDualDoc.id}
                    src={dualDocUrl}
                    title={selectedDualDoc.name}
                    className="w-full h-[540px] bg-white"
                  />
                ) : selectedDualDoc.kind === 'image' ? (
                  <img
                    src={dualDocUrl}
                    alt={selectedDualDoc.name}
                    className="max-h-[540px] object-contain mx-auto"
                  />
                ) : dualDocText !== null ? (
                  <pre className="w-full h-[520px] overflow-auto p-5 text-sm leading-relaxed whitespace-pre-wrap font-sans text-[#111827] dark:text-slate-100">
                    {dualDocText}
                  </pre>
                ) : (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#6B7280]">
                      Visualização inline indisponível para .{selectedDualDoc.ext}.
                    </p>
                    <button
                      type="button"
                      onClick={() => openMaterialInNewTab(selectedDualDoc)}
                      className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                    >
                      Baixar / Abrir Arquivo
                    </button>
                  </div>
                )}
              </div>

              {/* Integrated Audio Deck */}
              <div className="rounded-2xl bg-[#F5F6FA] dark:bg-slate-800/70 border border-borderSubtle dark:border-slate-700 p-4 space-y-3">
                {selectedDualAudio && dualAudioUrl ? (
                  <>
                    <audio
                      key={selectedDualAudio.id}
                      ref={dualAudioRef}
                      src={dualAudioUrl}
                      controls
                      className="w-full"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (dualAudioRef.current) {
                              dualAudioRef.current.currentTime = Math.max(
                                0,
                                dualAudioRef.current.currentTime - 5
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 text-xs font-semibold text-[#4B5563] dark:text-slate-200 hover:text-brand-600"
                        >
                          <RotateCcw className="w-3 h-3" /> -5s
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (dualAudioRef.current) {
                              dualAudioRef.current.currentTime += 5;
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 text-xs font-semibold text-[#4B5563] dark:text-slate-200 hover:text-brand-600"
                        >
                          <RotateCw className="w-3 h-3" /> +5s
                        </button>

                        {[0.75, 0.9, 1, 1.25, 1.5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setDualAudioRate(r)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold ${
                              dualAudioRate === r
                                ? 'bg-brand-600 text-white'
                                : 'bg-white dark:bg-slate-700 text-[#6B7280] dark:text-slate-300'
                            }`}
                          >
                            {r}x
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDualAudioLoop((l) => !l)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                            dualAudioLoop
                              ? 'bg-brand-600 text-white'
                              : 'bg-white dark:bg-slate-700 text-[#4B5563] dark:text-slate-300'
                          }`}
                        >
                          <Repeat className="w-3.5 h-3.5" /> Loop (Shadowing)
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            playAudioItem({
                              courseId: course.id,
                              fileId: selectedDualAudio.id,
                              name: selectedDualAudio.name,
                              displayName: selectedDualAudio.displayName,
                              moduleName: mod.name,
                              stageName: stage.name,
                              relativePath: selectedDualAudio.relativePath,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-brand-100 dark:bg-brand-900/50 text-brand-700 dark:text-brand-200 text-xs font-bold"
                        >
                          <Headphones className="w-3.5 h-3.5" /> Enviar p/ Player Global
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#6B7280] dark:text-slate-400 text-center py-2">
                    Nenhum áudio disponível ou pasta desconectada.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* MODE 3: MATERIALS VIEWER */}
          {mainMode === 'materials' && (
            <div className="bg-white dark:bg-[#171422] rounded-2xl p-4 sm:p-5 shadow-card border border-borderSubtle dark:border-slate-800/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#111827] dark:text-white">
                    Materiais do Módulo ({mod.materials.length} arquivos · {mod.audios.length} áudios)
                  </h3>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    Clique em um material na lista lateral para pré-visualizar ou abrir.
                  </p>
                </div>
                {previewMaterial && (
                  <button
                    type="button"
                    onClick={() => openMaterialInNewTab(previewMaterial)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Abrir Arquivo
                  </button>
                )}
              </div>

              {previewMaterial ? (
                <div className="rounded-2xl overflow-hidden border border-borderSubtle dark:border-slate-800 bg-[#F5F6FA] dark:bg-slate-900 min-h-[480px] flex items-center justify-center">
                  {!previewMatUrl ? (
                    <div className="p-6 text-center space-y-3">
                      <p className="text-xs font-semibold text-[#6B7280]">
                        Pasta desconectada ou carregando arquivo...
                      </p>
                      {!isConnected && (
                        <button
                          type="button"
                          onClick={onRequestReconnect}
                          className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
                        >
                          Reconectar Pasta
                        </button>
                      )}
                    </div>
                  ) : previewMaterial.kind === 'pdf' ? (
                    <iframe
                      key={previewMaterial.id}
                      src={previewMatUrl}
                      title={previewMaterial.name}
                      className="w-full h-[540px] bg-white"
                    />
                  ) : previewMaterial.kind === 'image' ? (
                    <img
                      src={previewMatUrl}
                      alt={previewMaterial.name}
                      className="max-h-[540px] object-contain mx-auto"
                    />
                  ) : previewMatText !== null ? (
                    <pre className="w-full h-[520px] overflow-auto p-5 text-sm leading-relaxed whitespace-pre-wrap font-sans text-[#111827] dark:text-slate-100">
                      {previewMatText}
                    </pre>
                  ) : (
                    <div className="p-6 text-center space-y-2">
                      <FileText className="w-10 h-10 text-brand-500 mx-auto" />
                      <p className="text-sm font-bold text-[#111827] dark:text-white">
                        {previewMaterial.name}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {formatFileSize(previewMaterial.size)}
                      </p>
                      <button
                        type="button"
                        onClick={() => openMaterialInNewTab(previewMaterial)}
                        className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
                      >
                        Abrir / Baixar
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[#6B7280] dark:text-slate-400">
                  Nenhum PDF ou documento encontrado neste módulo.
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT MODULE PLAYLIST SIDEBAR (4 cols on XL) */}
        <div className="xl:col-span-4 bg-white dark:bg-[#171422] rounded-2xl p-4 shadow-card border border-borderSubtle dark:border-slate-800/80 flex flex-col max-h-[760px]">
          <div className="mb-3">
            <h4 className="text-sm font-extrabold text-[#111827] dark:text-white truncate mb-2">
              {mod.name}
            </h4>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={playlistSearch}
                onChange={(e) => setPlaylistSearch(e.target.value)}
                placeholder="Pesquisar neste módulo..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/80 border border-borderSubtle dark:border-slate-700 text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              />
            </div>
          </div>

          {/* 4 Tabs: Aulas | Mat. | Dual | Fila */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F5F6FA] dark:bg-slate-800 mb-3 text-[11px]">
            {(
              [
                ['aulas', `Aulas (${mod.lessons.length})`],
                ['materiais', `Mat. (${mod.materials.length + mod.audios.length})`],
                ['dual', 'Dual'],
                ['fila', `Fila (${audioState.queue.length})`],
              ] as [SideTab, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setSideTab(t);
                  if (t === 'dual') setMainMode('dual');
                }}
                className={`py-1.5 px-1 rounded-lg font-bold truncate transition-colors ${
                  sideTab === t
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* TAB: AULAS */}
          {sideTab === 'aulas' && (
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {filteredLessons.length === 0 ? (
                <p className="text-xs text-[#6B7280] text-center py-6">
                  Nenhuma aula encontrada.
                </p>
              ) : (
                filteredLessons.map((lesson, idx) => {
                  const prog = getLessonProgress(lesson.id);
                  const isActive = mainMode === 'video' && activeLesson?.id === lesson.id;
                  const pctWatched =
                    prog.durationSec && prog.durationSec > 0
                      ? Math.min(100, Math.round((prog.lastPositionSec / prog.durationSec) * 100))
                      : 0;

                  return (
                    <div
                      key={lesson.id}
                      onClick={() => {
                        setActiveLessonId(lesson.id);
                        setMainMode('video');
                      }}
                      className={`cursor-pointer p-2.5 rounded-xl border transition-all flex items-start gap-2.5 ${
                        isActive
                          ? 'bg-brand-50 dark:bg-brand-900/40 border-brand-300 dark:border-brand-700'
                          : 'bg-[#F5F6FA] dark:bg-slate-800/50 border-transparent hover:border-brand-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLessonCompleted(course.id, lesson.id);
                        }}
                        title={prog.completed ? 'Desmarcar concluída' : 'Marcar como concluída'}
                        className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          prog.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                        }`}
                      >
                        {prog.completed && <Check className="w-3 h-3" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-bold leading-snug line-clamp-2 ${
                            isActive
                              ? 'text-brand-700 dark:text-brand-200'
                              : prog.completed
                              ? 'text-[#6B7280] dark:text-slate-400'
                              : 'text-[#111827] dark:text-slate-100'
                          }`}
                        >
                          {lesson.displayName}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-[#6B7280] dark:text-slate-400">
                          <span>Aula {idx + 1}</span>
                          {prog.durationSec ? (
                            <span>· {formatDuration(prog.durationSec)}</span>
                          ) : null}
                          {!prog.completed && pctWatched > 3 && (
                            <span className="text-brand-600 dark:text-brand-300 font-bold">
                              · {pctWatched}%
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLessonFavorite(lesson.id);
                        }}
                        className={`p-1 rounded-lg shrink-0 ${
                          prog.favorite
                            ? 'text-amber-500'
                            : 'text-[#9CA3AF] hover:text-amber-500'
                        }`}
                        title="Favoritar aula"
                      >
                        <Star className="w-3.5 h-3.5" fill={prog.favorite ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB: MATERIAIS & ÁUDIOS */}
          {sideTab === 'materiais' && (
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* PDFs / Docs */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] mb-1.5">
                  PDFs e Documentos ({filteredMaterials.length})
                </p>
                {filteredMaterials.length === 0 ? (
                  <p className="text-xs text-[#6B7280] py-2">Nenhum documento.</p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredMaterials.map((mat) => (
                      <div
                        key={mat.id}
                        onClick={() => {
                          setPreviewMaterial(mat);
                          setMainMode('materials');
                        }}
                        className={`cursor-pointer p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                          mainMode === 'materials' && previewMaterial?.id === mat.id
                            ? 'bg-brand-50 dark:bg-brand-900/40 border-brand-300 dark:border-brand-700'
                            : 'bg-[#F5F6FA] dark:bg-slate-800/50 border-transparent hover:border-brand-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#111827] dark:text-slate-100 truncate">
                              {mat.name}
                            </p>
                            <p className="text-[10px] text-[#6B7280] uppercase">
                              {mat.ext} · {formatFileSize(mat.size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openMaterialInNewTab(mat);
                          }}
                          className="p-1.5 rounded-lg text-[#6B7280] hover:text-brand-600 shrink-0"
                          title="Abrir em nova aba"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audios */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                    Áudios ({filteredAudios.length})
                  </p>
                  {mod.audios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => enqueueModuleAudios(course.id, stage.name, mod, true)}
                      className="text-[10px] font-bold text-brand-600 hover:underline"
                    >
                      + Tocar todos
                    </button>
                  )}
                </div>
                {filteredAudios.length === 0 ? (
                  <p className="text-xs text-[#6B7280] py-2">Nenhum áudio.</p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredAudios.map((aud) => {
                      const item = {
                        courseId: course.id,
                        fileId: aud.id,
                        name: aud.name,
                        displayName: aud.displayName,
                        moduleName: mod.name,
                        stageName: stage.name,
                        relativePath: aud.relativePath,
                      };
                      return (
                        <div
                          key={aud.id}
                          className="p-2.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/50 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => playAudioItem(item)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                          >
                            <Headphones className="w-4 h-4 text-brand-600 shrink-0" />
                            <span className="text-xs font-bold text-[#111827] dark:text-slate-100 truncate hover:text-brand-600">
                              {aud.displayName}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => enqueueAudioItem(item)}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-brand-600 shrink-0"
                            title="Adicionar à fila global"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: DUAL SUMMARY */}
          {sideTab === 'dual' && (
            <div className="flex-1 flex flex-col justify-between gap-4 py-4 px-2 text-center">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-brand-100 dark:bg-brand-900/50 text-brand-600 dark:text-brand-300 flex items-center justify-center mx-auto">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h5 className="text-sm font-extrabold text-[#111827] dark:text-white">
                  Modo Texto + Áudio
                </h5>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 leading-relaxed">
                  Combine a leitura do PDF com a narração em áudio na mesma tela, com avanço rápido
                  de 5s, velocidade ajustável e modo Loop para praticar escuta ativa e shadowing.
                </p>
                <div className="flex justify-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                    {readableDocs.length} textos/PDFs
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                    {mod.audios.length} áudios
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMainMode('dual')}
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm"
              >
                {mainMode === 'dual' ? 'Modo Dual Ativo' : 'Iniciar Leitura + Áudio'}
              </button>
            </div>
          )}

          {/* TAB: FILA GLOBAL */}
          {sideTab === 'fila' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                {mod.audios.length > 0 && (
                  <button
                    type="button"
                    onClick={() => enqueueModuleAudios(course.id, stage.name, mod, false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200 text-[11px] font-bold"
                  >
                    <Plus className="w-3 h-3" /> Enfileirar módulo
                  </button>
                )}
                {audioState.queue.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAudioQueue}
                    className="text-[11px] font-semibold text-rose-500 hover:underline ml-auto"
                  >
                    Limpar fila
                  </button>
                )}
              </div>

              {audioState.queue.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 space-y-2">
                  <ListMusic className="w-8 h-8 text-[#9CA3AF]" />
                  <p className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                    Fila de áudio vazia.
                  </p>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Adicione áudios da aba Materiais para ouvir continuamente enquanto navega pelo
                    RoadFlow.
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {audioState.queue.map((item, idx) => {
                    const isActive = idx === audioState.currentIndex;
                    return (
                      <div
                        key={`${item.fileId}-${idx}`}
                        className={`p-2 rounded-xl flex items-center justify-between gap-2 text-xs ${
                          isActive
                            ? 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200 font-bold'
                            : 'bg-[#F5F6FA] dark:bg-slate-800/50 text-[#374151] dark:text-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectQueueIndex(idx)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate">{item.displayName}</p>
                          <p className="text-[10px] text-[#6B7280] truncate">{item.moduleName}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeQueueIndex(idx)}
                          className="p-1 text-[#9CA3AF] hover:text-rose-500 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
