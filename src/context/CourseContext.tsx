import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useApp } from './AppContext';
import {
  createInitialCoursesData,
  type AudioQueueItem,
  type CourseFileEntry,
  type CourseLessonProgress,
  type CourseModule,
  type CourseStage,
  type LocalCourse,
} from '../types/course';
import {
  checkDirectoryPermission,
  deleteCourseDirectoryHandle,
  getCourseDirectoryHandle,
  hasCourseMemoryFiles,
  isFileSystemAccessSupported,
  requestDirectoryPermission,
  resolveCourseFile,
  saveCourseDirectoryHandle,
  setCourseMemoryFiles,
} from '../db/courseStorage';
import {
  buildLocalCourseFromRawFiles,
  scanDirectoryHandle,
  scanFileList,
} from '../utils/courseScanner';
import {
  buildLocalServerFileUrl,
  fetchLocalServerCourses,
  pickLocalServerCourse,
  removeLocalServerCourse,
  safeRevokeObjectUrl,
  type ServerMountedCourse,
} from '../utils/localCourseServer';
import { formatDateBR, getLastNDays, getTodayKey } from '../utils/date';

export type FolderConnectionStatus = 'connected' | 'needs-permission' | 'needs-reselect';

export interface StageMetricItem {
  id: string;
  name: string;
  completedLessons: number;
  totalLessons: number;
  percent: number;
  completedModules: number;
  totalModules: number;
}

export interface CourseMetrics {
  totalLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  pendingLessons: number;
  percent: number;
  totalModules: number;
  completedModules: number;
  inProgressModules: number;
  totalMinutes: number;
  avgMinutesPerActiveDay: number;
  activeDays: number;
  completedLast7Days: number;
  weeklyVelocity: number;
  estimatedWeeksLeft: number | null;
  currentStreak: number;
  longestStreak: number;
  favoritesCount: number;
  totalAudios: number;
  totalMaterials: number;
  stageBreakdown: StageMetricItem[];
  last14Days: { date: string; label: string; lessonsCompleted: number; minutes: number }[];
}

export interface GlobalAudioState {
  queue: AudioQueueItem[];
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  loop: boolean;
  error: string | null;
}

interface CourseContextValue {
  courses: LocalCourse[];
  activeCourse: LocalCourse | null;
  activeCourseId: string | undefined;
  setActiveCourseId: (id: string) => void;
  connectionStatus: Record<string, FolderConnectionStatus>;
  scanning: boolean;
  scanError: string | null;
  clearScanError: () => void;
  fsaSupported: boolean;
  localServerAvailable: boolean;

  linkCourseViaLocalServer: (opts?: {
    courseId?: string;
    name?: string;
    path?: string;
  }) => Promise<LocalCourse | null>;
  syncLocalServerCourses: () => Promise<boolean>;
  addCourseViaDirectoryPicker: (relinkCourseId?: string) => Promise<LocalCourse | null>;
  addCourseViaFileList: (files: FileList | File[], relinkCourseId?: string) => Promise<LocalCourse | null>;
  reconnectCourse: (courseId: string) => Promise<boolean>;
  rescanCourse: (courseId: string) => Promise<boolean>;
  renameCourse: (courseId: string, name: string) => void;
  removeCourse: (courseId: string) => Promise<void>;

  getLessonProgress: (lessonId: string) => CourseLessonProgress;
  toggleLessonCompleted: (courseId: string, lessonId: string, forceValue?: boolean) => void;
  toggleLessonFavorite: (lessonId: string) => void;
  updateLessonPosition: (lessonId: string, positionSec: number, durationSec?: number) => void;
  updateLessonNotes: (lessonId: string, notes: string) => void;
  recordStudyMinutes: (courseId: string, minutes: number, lessonId?: string) => void;
  getCourseActivity: (courseId: string) => Record<string, { date: string; lessonsCompleted: number; minutes: number; sessions: number }>;
  setCourseDayActivity: (
    courseId: string,
    dateKey: string,
    values: { lessonsCompleted: number; minutes: number; sessions: number }
  ) => void;
  setLastOpened: (
    courseId: string,
    payload: {
      stageId: string;
      moduleId: string;
      lessonId?: string;
      mode?: 'video' | 'dual' | 'materials';
    }
  ) => void;
  getLastOpened: (courseId: string) => {
    stageId: string;
    moduleId: string;
    lessonId?: string;
    mode?: 'video' | 'dual' | 'materials';
    updatedAt: string;
  } | null;

  playbackRate: number;
  setPlaybackRate: (rate: number) => void;

  getModuleStats: (mod: CourseModule) => { completed: number; total: number; percent: number };
  getStageStats: (stage: CourseStage) => {
    completed: number;
    total: number;
    percent: number;
    completedModules: number;
    totalModules: number;
  };
  getCourseMetrics: (course: LocalCourse) => CourseMetrics;

  resolveFileUrl: (courseId: string, relativePath: string) => Promise<string | null>;

  // Global Audio Player
  audioState: GlobalAudioState;
  playAudioItem: (item: AudioQueueItem) => void;
  enqueueAudioItem: (item: AudioQueueItem) => void;
  enqueueModuleAudios: (courseId: string, stageName: string, mod: CourseModule, playNow?: boolean) => void;
  toggleGlobalAudioPlay: () => void;
  nextGlobalAudio: () => void;
  prevGlobalAudio: () => void;
  selectQueueIndex: (index: number) => void;
  removeQueueIndex: (index: number) => void;
  clearAudioQueue: () => void;
  seekGlobalAudio: (seconds: number) => void;
  setGlobalAudioVolume: (volume: number) => void;
  setGlobalAudioRate: (rate: number) => void;
  toggleGlobalAudioLoop: () => void;
}

const DEFAULT_LESSON_PROGRESS: CourseLessonProgress = {
  completed: false,
  favorite: false,
  lastPositionSec: 0,
  watchedMinutes: 0,
  notes: '',
  updatedAt: '',
};

const CourseContext = createContext<CourseContextValue | null>(null);

interface WindowWithPicker extends Window {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}

function calculateCourseStreaks(activityByDate: Record<string, { lessonsCompleted: number; minutes: number }>): {
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
} {
  const activeDates = Object.entries(activityByDate)
    .filter(([, act]) => act.lessonsCompleted > 0 || act.minutes > 0)
    .map(([d]) => d)
    .sort();

  const activeSet = new Set(activeDates);
  const activeDays = activeDates.length;
  if (activeDays === 0) return { currentStreak: 0, longestStreak: 0, activeDays: 0 };

  let currentStreak = 0;
  const cursor = new Date();
  const todayKey = getTodayKey();
  if (!activeSet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
      cursor.getDate()
    ).padStart(2, '0')}`;
    if (activeSet.has(key)) {
      currentStreak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  let longestStreak = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const dateStr of activeDates) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const ms = new Date(y, m - 1, d).getTime();
    if (prevMs !== null && Math.round((ms - prevMs) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevMs = ms;
  }

  return { currentStreak, longestStreak, activeDays };
}

export const CourseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { loaded, state, updateCoursesData, logActivity } = useApp();
  const coursesData = state.coursesData || createInitialCoursesData();

  const [connectionStatus, setConnectionStatus] = useState<Record<string, FolderConnectionStatus>>({});
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [localServerAvailable, setLocalServerAvailable] = useState(false);

  // Maps RoadFlow courseId -> mounted server courseId when backed by server.py / Vite bridge
  const serverCourseIdMapRef = useRef<Map<string, string>>(new Map());
  const initialServerSyncRef = useRef(false);

  // Global Audio element & state
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const audioListenedSecRef = useRef<number>(0);

  const [audioState, setAudioState] = useState<GlobalAudioState>({
    queue: coursesData.audioQueue || [],
    currentIndex: coursesData.audioQueue?.length ? 0 : -1,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    playbackRate: coursesData.playbackRate || 1,
    loop: false,
    error: null,
  });

  // Sync saved audioQueue once coursesData loads
  const syncedQueueOnceRef = useRef(false);
  useEffect(() => {
    if (!syncedQueueOnceRef.current && coursesData.audioQueue.length > 0) {
      syncedQueueOnceRef.current = true;
      setAudioState((prev) => ({
        ...prev,
        queue: coursesData.audioQueue,
        currentIndex: prev.currentIndex >= 0 ? prev.currentIndex : 0,
      }));
    }
  }, [coursesData.audioQueue]);

  const courses = coursesData.courses;
  const activeCourseId = coursesData.activeCourseId || courses[0]?.id;
  const activeCourse = useMemo(
    () => courses.find((c) => c.id === activeCourseId) || courses[0] || null,
    [courses, activeCourseId]
  );

  // Check directory handles connection status on mount & when courses change
  const refreshConnectionStatuses = useCallback(async () => {
    const next: Record<string, FolderConnectionStatus> = {};
    for (const c of courses) {
      if (serverCourseIdMapRef.current.has(c.id)) {
        next[c.id] = 'connected';
        continue;
      }
      if (hasCourseMemoryFiles(c.id)) {
        next[c.id] = 'connected';
        continue;
      }
      const handle = await getCourseDirectoryHandle(c.id);
      if (handle) {
        const granted = await checkDirectoryPermission(handle);
        next[c.id] = granted ? 'connected' : 'needs-permission';
      } else {
        next[c.id] = 'needs-reselect';
      }
    }
    setConnectionStatus(next);
  }, [courses]);

  useEffect(() => {
    refreshConnectionStatuses();
  }, [refreshConnectionStatuses]);

  const coursesRef = useRef(courses);
  useEffect(() => {
    coursesRef.current = courses;
  }, [courses]);

  const applyServerCourses = useCallback(
    (mountedList: ServerMountedCourse[], selectCourseId?: string): LocalCourse[] => {
      const existingList = coursesRef.current;
      const builtCourses: LocalCourse[] = [];
      const nextMap = new Map(serverCourseIdMapRef.current);

      for (const sc of mountedList) {
        if (!sc.available || sc.files.length === 0) continue;
        const matchedExisting = existingList.find(
          (c) =>
            c.id === sc.id ||
            c.folderName.toLowerCase() === sc.folderName.toLowerCase()
        );
        const targetId = matchedExisting?.id || sc.id;
        const targetName = matchedExisting?.name || sc.name;

        const { course } = buildLocalCourseFromRawFiles(
          sc.folderName,
          sc.files,
          'local-server',
          targetId,
          targetName,
          sc.path
        );
        if (course.stages.length === 0) continue;

        nextMap.set(course.id, sc.id);
        builtCourses.push(course);
      }

      serverCourseIdMapRef.current = nextMap;

      if (builtCourses.length > 0) {
        updateCoursesData((prev) => {
          const byId = new Map(prev.courses.map((c) => [c.id, c]));
          for (const bc of builtCourses) {
            const old = byId.get(bc.id);
            byId.set(
              bc.id,
              old ? { ...bc, addedAt: old.addedAt, name: old.name } : bc
            );
          }
          const nextCourses = Array.from(byId.values());
          return {
            ...prev,
            courses: nextCourses,
            activeCourseId: selectCourseId || prev.activeCourseId || builtCourses[0].id,
          };
        });

        setConnectionStatus((prev) => {
          const updated = { ...prev };
          for (const bc of builtCourses) {
            updated[bc.id] = 'connected';
          }
          return updated;
        });
      }

      return builtCourses;
    },
    [updateCoursesData]
  );

  const syncLocalServerCourses = useCallback(async (): Promise<boolean> => {
    const mountedList = await fetchLocalServerCourses();
    if (mountedList === null) {
      setLocalServerAvailable(false);
      return false;
    }
    setLocalServerAvailable(true);

    // Rebuild server map cleanly from live server response
    const freshMap = new Map<string, string>();
    serverCourseIdMapRef.current = freshMap;
    applyServerCourses(mountedList);
    return true;
  }, [applyServerCourses]);

  // Automatically connect permanently mounted local courses on startup (no reconnect needed!)
  useEffect(() => {
    if (!loaded || initialServerSyncRef.current) return;
    initialServerSyncRef.current = true;
    syncLocalServerCourses();
  }, [loaded, syncLocalServerCourses]);

  const setActiveCourseId = useCallback(
    (id: string) => {
      updateCoursesData((prev) => ({ ...prev, activeCourseId: id }));
    },
    [updateCoursesData]
  );

  const upsertCourse = useCallback(
    (scannedCourse: LocalCourse) => {
      updateCoursesData((prev) => {
        const exists = prev.courses.some((c) => c.id === scannedCourse.id);
        const nextCourses = exists
          ? prev.courses.map((c) =>
              c.id === scannedCourse.id
                ? { ...scannedCourse, addedAt: c.addedAt, name: c.name }
                : c
            )
          : [...prev.courses, scannedCourse];
        return {
          ...prev,
          courses: nextCourses,
          activeCourseId: scannedCourse.id,
        };
      });
    },
    [updateCoursesData]
  );

  const linkCourseViaLocalServer = useCallback(
    async (opts?: {
      courseId?: string;
      name?: string;
      path?: string;
    }): Promise<LocalCourse | null> => {
      setScanError(null);
      try {
        setScanning(true);
        const result = await pickLocalServerCourse(opts);
        if (result.cancelled) return null;
        if (result.error || !result.course) {
          setScanError(result.error || 'Não foi possível vincular a pasta selecionada.');
          return null;
        }
        if (!result.course.available || result.course.files.length === 0) {
          setScanError(
            'Nenhum arquivo de vídeo, áudio ou material foi encontrado nesta pasta. Verifique se selecionou a pasta raiz do curso.'
          );
          return null;
        }
        const built = applyServerCourses([result.course], opts?.courseId || result.course.id);
        if (built.length === 0) {
          setScanError(
            'Nenhum vídeo, áudio ou PDF reconhecido foi encontrado na pasta selecionada.'
          );
          return null;
        }
        return built[0];
      } catch (err) {
        setScanError(
          err instanceof Error ? err.message : 'Erro ao vincular pasta no servidor local.'
        );
        return null;
      } finally {
        setScanning(false);
      }
    },
    [applyServerCourses]
  );

  const addCourseViaDirectoryPicker = useCallback(
    async (relinkCourseId?: string): Promise<LocalCourse | null> => {
      setScanError(null);
      const picker = (window as WindowWithPicker).showDirectoryPicker;
      if (typeof picker !== 'function') {
        setScanError(
          'Seu navegador não suporta acesso direto a pastas. Use o botão "Selecionar Pasta (Compatibilidade)".'
        );
        return null;
      }

      try {
        const dirHandle = await picker({ mode: 'read' });
        setScanning(true);
        const existing = relinkCourseId
          ? courses.find((c) => c.id === relinkCourseId)
          : undefined;
        const { course, fileMap } = await scanDirectoryHandle(
          dirHandle,
          existing?.id,
          existing?.name
        );
        if (course.stages.length === 0) {
          setScanError(
            'Nenhum arquivo de vídeo, áudio ou material foi encontrado nesta pasta. Verifique se selecionou a pasta raiz do curso.'
          );
          return null;
        }
        await saveCourseDirectoryHandle(course.id, dirHandle);
        setCourseMemoryFiles(course.id, fileMap);
        upsertCourse(course);
        setConnectionStatus((prev) => ({ ...prev, [course.id]: 'connected' }));
        return course;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') {
          return null;
        }
        setScanError(
          err instanceof Error ? err.message : 'Não foi possível ler a pasta selecionada.'
        );
        return null;
      } finally {
        setScanning(false);
      }
    },
    [courses, upsertCourse]
  );

  const addCourseViaFileList = useCallback(
    async (files: FileList | File[], relinkCourseId?: string): Promise<LocalCourse | null> => {
      setScanError(null);
      try {
        setScanning(true);
        const existing = relinkCourseId
          ? courses.find((c) => c.id === relinkCourseId)
          : undefined;
        const { course, fileMap } = scanFileList(
          files,
          existing?.id,
          existing?.name
        );
        if (course.stages.length === 0) {
          setScanError(
            'Nenhum vídeo, áudio ou PDF encontrado na pasta selecionada.'
          );
          return null;
        }
        setCourseMemoryFiles(course.id, fileMap);
        upsertCourse(course);
        setConnectionStatus((prev) => ({ ...prev, [course.id]: 'connected' }));
        return course;
      } catch (err) {
        setScanError(
          err instanceof Error ? err.message : 'Erro ao mapear arquivos da pasta.'
        );
        return null;
      } finally {
        setScanning(false);
      }
    },
    [courses, upsertCourse]
  );

  const reconnectCourse = useCallback(async (courseId: string): Promise<boolean> => {
    setScanError(null);
    const handle = await getCourseDirectoryHandle(courseId);
    if (!handle) {
      setConnectionStatus((prev) => ({ ...prev, [courseId]: 'needs-reselect' }));
      return false;
    }
    const granted = await requestDirectoryPermission(handle);
    if (granted) {
      setConnectionStatus((prev) => ({ ...prev, [courseId]: 'connected' }));
      return true;
    }
    return false;
  }, []);

  const rescanCourse = useCallback(
    async (courseId: string): Promise<boolean> => {
      setScanError(null);
      const existing = courses.find((c) => c.id === courseId);
      if (!existing) return false;

      if (existing.sourceType === 'local-server' || serverCourseIdMapRef.current.has(courseId)) {
        try {
          setScanning(true);
          return await syncLocalServerCourses();
        } finally {
          setScanning(false);
        }
      }

      const handle = await getCourseDirectoryHandle(courseId);
      if (!handle) {
        setScanError('Para reescanear, selecione novamente a pasta do curso.');
        return false;
      }
      const granted = await requestDirectoryPermission(handle);
      if (!granted) return false;
      try {
        setScanning(true);
        const { course, fileMap } = await scanDirectoryHandle(handle, existing.id, existing.name);
        setCourseMemoryFiles(course.id, fileMap);
        upsertCourse(course);
        setConnectionStatus((prev) => ({ ...prev, [course.id]: 'connected' }));
        return true;
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'Erro ao reescanear a pasta.');
        return false;
      } finally {
        setScanning(false);
      }
    },
    [courses, upsertCourse, syncLocalServerCourses]
  );

  const renameCourse = useCallback(
    (courseId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      updateCoursesData((prev) => ({
        ...prev,
        courses: prev.courses.map((c) => (c.id === courseId ? { ...c, name: trimmed } : c)),
      }));
    },
    [updateCoursesData]
  );

  const removeCourse = useCallback(
    async (courseId: string) => {
      const serverId = serverCourseIdMapRef.current.get(courseId);
      if (serverId) {
        serverCourseIdMapRef.current.delete(courseId);
        await removeLocalServerCourse(serverId);
      }
      await deleteCourseDirectoryHandle(courseId);
      updateCoursesData((prev) => {
        const remaining = prev.courses.filter((c) => c.id !== courseId);
        return {
          ...prev,
          courses: remaining,
          activeCourseId:
            prev.activeCourseId === courseId ? remaining[0]?.id : prev.activeCourseId,
          audioQueue: prev.audioQueue.filter((q) => q.courseId !== courseId),
        };
      });
      setAudioState((prev) => {
        const nextQueue = prev.queue.filter((q) => q.courseId !== courseId);
        return {
          ...prev,
          queue: nextQueue,
          currentIndex: nextQueue.length ? Math.min(prev.currentIndex, nextQueue.length - 1) : -1,
          isPlaying: nextQueue.length ? prev.isPlaying : false,
        };
      });
    },
    [updateCoursesData]
  );

  const getLessonProgress = useCallback(
    (lessonId: string): CourseLessonProgress => {
      return coursesData.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS;
    },
    [coursesData.lessonProgress]
  );

  const recordCourseDailyActivity = useCallback(
    (courseId: string, delta: { lessonsCompleted?: number; minutes?: number; sessions?: number }) => {
      const today = getTodayKey();
      updateCoursesData((prev) => {
        const courseDays = prev.courseActivity[courseId] || {};
        const cur = courseDays[today] || {
          date: today,
          lessonsCompleted: 0,
          minutes: 0,
          sessions: 0,
        };
        return {
          ...prev,
          courseActivity: {
            ...prev.courseActivity,
            [courseId]: {
              ...courseDays,
              [today]: {
                date: today,
                lessonsCompleted: Math.max(0, cur.lessonsCompleted + (delta.lessonsCompleted || 0)),
                minutes: Math.max(0, cur.minutes + (delta.minutes || 0)),
                sessions: Math.max(0, cur.sessions + (delta.sessions || 0)),
              },
            },
          },
        };
      });

      // Mirror activity into RoadFlow global activity log (feeds Heatmap & total study time!)
      logActivity(today, `course:${courseId}`, {
        topics: delta.lessonsCompleted || 0,
        minutes: delta.minutes || 0,
        sessions: delta.sessions || 0,
      });
    },
    [updateCoursesData, logActivity]
  );

  const toggleLessonCompleted = useCallback(
    (courseId: string, lessonId: string, forceValue?: boolean) => {
      const current = coursesData.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS;
      const nextCompleted = forceValue !== undefined ? forceValue : !current.completed;
      if (nextCompleted === current.completed) return;

      const nowIso = new Date().toISOString();
      updateCoursesData((prev) => ({
        ...prev,
        lessonProgress: {
          ...prev.lessonProgress,
          [lessonId]: {
            ...(prev.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS),
            completed: nextCompleted,
            completedAt: nextCompleted ? nowIso : undefined,
            updatedAt: nowIso,
          },
        },
      }));

      if (nextCompleted) {
        recordCourseDailyActivity(courseId, { lessonsCompleted: 1, sessions: 1 });
      }
    },
    [coursesData.lessonProgress, updateCoursesData, recordCourseDailyActivity]
  );

  const toggleLessonFavorite = useCallback(
    (lessonId: string) => {
      const nowIso = new Date().toISOString();
      updateCoursesData((prev) => {
        const cur = prev.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS;
        return {
          ...prev,
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              ...cur,
              favorite: !cur.favorite,
              updatedAt: nowIso,
            },
          },
        };
      });
    },
    [updateCoursesData]
  );

  const updateLessonPosition = useCallback(
    (lessonId: string, positionSec: number, durationSec?: number) => {
      const nowIso = new Date().toISOString();
      updateCoursesData((prev) => {
        const cur = prev.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS;
        return {
          ...prev,
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              ...cur,
              lastPositionSec: Math.max(0, Math.floor(positionSec)),
              durationSec:
                durationSec && Number.isFinite(durationSec) && durationSec > 0
                  ? Math.floor(durationSec)
                  : cur.durationSec,
              updatedAt: nowIso,
            },
          },
        };
      });
    },
    [updateCoursesData]
  );

  const updateLessonNotes = useCallback(
    (lessonId: string, notes: string) => {
      const nowIso = new Date().toISOString();
      updateCoursesData((prev) => {
        const cur = prev.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS;
        return {
          ...prev,
          lessonProgress: {
            ...prev.lessonProgress,
            [lessonId]: {
              ...cur,
              notes,
              updatedAt: nowIso,
            },
          },
        };
      });
    },
    [updateCoursesData]
  );

  const recordStudyMinutes = useCallback(
    (courseId: string, minutes: number, lessonId?: string) => {
      if (minutes <= 0) return;
      if (lessonId) {
        const nowIso = new Date().toISOString();
        updateCoursesData((prev) => {
          const cur = prev.lessonProgress[lessonId] || DEFAULT_LESSON_PROGRESS;
          return {
            ...prev,
            lessonProgress: {
              ...prev.lessonProgress,
              [lessonId]: {
                ...cur,
                watchedMinutes: (cur.watchedMinutes || 0) + minutes,
                updatedAt: nowIso,
              },
            },
          };
        });
      }
      recordCourseDailyActivity(courseId, { minutes });
    },
    [updateCoursesData, recordCourseDailyActivity]
  );

  const getCourseActivity = useCallback(
    (courseId: string) => {
      return coursesData.courseActivity[courseId] || {};
    },
    [coursesData.courseActivity]
  );

  const setCourseDayActivity = useCallback(
    (
      courseId: string,
      dateKey: string,
      values: { lessonsCompleted: number; minutes: number; sessions: number }
    ) => {
      const nextLessons = Math.max(0, Math.floor(values.lessonsCompleted || 0));
      const nextMinutes = Math.max(0, Math.floor(values.minutes || 0));
      const nextSessions = Math.max(0, Math.floor(values.sessions || 0));

      const prevDay = coursesData.courseActivity[courseId]?.[dateKey];
      const deltaLessons = nextLessons - (prevDay?.lessonsCompleted || 0);
      const deltaMinutes = nextMinutes - (prevDay?.minutes || 0);
      const deltaSessions = nextSessions - (prevDay?.sessions || 0);

      updateCoursesData((prev) => ({
        ...prev,
        courseActivity: {
          ...prev.courseActivity,
          [courseId]: {
            ...(prev.courseActivity[courseId] || {}),
            [dateKey]: {
              date: dateKey,
              lessonsCompleted: nextLessons,
              minutes: nextMinutes,
              sessions: nextSessions,
            },
          },
        },
      }));

      if (deltaLessons !== 0 || deltaMinutes !== 0 || deltaSessions !== 0) {
        logActivity(dateKey, `course:${courseId}`, {
          topics: deltaLessons,
          minutes: deltaMinutes,
          sessions: deltaSessions,
        });
      }
    },
    [coursesData.courseActivity, updateCoursesData, logActivity]
  );

  const setLastOpened = useCallback(
    (
      courseId: string,
      payload: {
        stageId: string;
        moduleId: string;
        lessonId?: string;
        mode?: 'video' | 'dual' | 'materials';
      }
    ) => {
      updateCoursesData((prev) => ({
        ...prev,
        lastOpenedByCourse: {
          ...prev.lastOpenedByCourse,
          [courseId]: {
            ...payload,
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    },
    [updateCoursesData]
  );

  const getLastOpened = useCallback(
    (courseId: string) => {
      return coursesData.lastOpenedByCourse[courseId] || null;
    },
    [coursesData.lastOpenedByCourse]
  );

  const setPlaybackRate = useCallback(
    (rate: number) => {
      updateCoursesData((prev) => ({ ...prev, playbackRate: rate }));
    },
    [updateCoursesData]
  );

  const getModuleStats = useCallback(
    (mod: CourseModule) => {
      const total = mod.lessons.length;
      const completed = mod.lessons.filter(
        (l) => coursesData.lessonProgress[l.id]?.completed
      ).length;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return { completed, total, percent };
    },
    [coursesData.lessonProgress]
  );

  const getStageStats = useCallback(
    (stage: CourseStage) => {
      let total = 0;
      let completed = 0;
      let completedModules = 0;
      for (const mod of stage.modules) {
        const ms = getModuleStats(mod);
        total += ms.total;
        completed += ms.completed;
        if (ms.total > 0 && ms.completed === ms.total) completedModules++;
      }
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return {
        completed,
        total,
        percent,
        completedModules,
        totalModules: stage.modules.length,
      };
    },
    [getModuleStats]
  );

  const getCourseMetrics = useCallback(
    (course: LocalCourse): CourseMetrics => {
      let totalLessons = 0;
      let completedLessons = 0;
      let inProgressLessons = 0;
      let favoritesCount = 0;
      let totalModules = 0;
      let completedModules = 0;
      let inProgressModules = 0;

      const stageBreakdown: StageMetricItem[] = [];

      for (const stage of course.stages) {
        let sTotal = 0;
        let sDone = 0;
        let sDoneMods = 0;

        for (const mod of stage.modules) {
          totalModules++;
          let mDone = 0;
          let mStarted = false;
          for (const lesson of mod.lessons) {
            totalLessons++;
            sTotal++;
            const lp = coursesData.lessonProgress[lesson.id];
            if (lp?.favorite) favoritesCount++;
            if (lp?.completed) {
              completedLessons++;
              sDone++;
              mDone++;
            } else if (lp && (lp.lastPositionSec > 10 || lp.watchedMinutes > 0)) {
              inProgressLessons++;
              mStarted = true;
            }
          }
          if (mod.lessons.length > 0 && mDone === mod.lessons.length) {
            completedModules++;
            sDoneMods++;
          } else if (mDone > 0 || mStarted) {
            inProgressModules++;
          }
        }

        stageBreakdown.push({
          id: stage.id,
          name: stage.name,
          completedLessons: sDone,
          totalLessons: sTotal,
          percent: sTotal > 0 ? Math.round((sDone / sTotal) * 100) : 0,
          completedModules: sDoneMods,
          totalModules: stage.modules.length,
        });
      }

      const pendingLessons = Math.max(0, totalLessons - completedLessons - inProgressLessons);
      const percent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      const actMap = coursesData.courseActivity[course.id] || {};
      const totalMinutes = Object.values(actMap).reduce((sum, a) => sum + (a.minutes || 0), 0);
      const { currentStreak, longestStreak, activeDays } = calculateCourseStreaks(actMap);
      const avgMinutesPerActiveDay = activeDays > 0 ? Math.round(totalMinutes / activeDays) : 0;

      const last7 = getLastNDays(7);
      const completedLast7Days = last7.reduce(
        (sum, d) => sum + (actMap[d]?.lessonsCompleted || 0),
        0
      );
      const last28 = getLastNDays(28);
      const completedLast28 = last28.reduce(
        (sum, d) => sum + (actMap[d]?.lessonsCompleted || 0),
        0
      );
      const weeklyVelocity = Number((completedLast28 / 4).toFixed(1));
      const remaining = totalLessons - completedLessons;
      const estimatedWeeksLeft =
        weeklyVelocity > 0 && remaining > 0 ? Math.ceil(remaining / weeklyVelocity) : null;

      const last14Days = getLastNDays(14).map((date) => ({
        date,
        label: formatDateBR(date).slice(0, 5),
        lessonsCompleted: actMap[date]?.lessonsCompleted || 0,
        minutes: actMap[date]?.minutes || 0,
      }));

      return {
        totalLessons,
        completedLessons,
        inProgressLessons,
        pendingLessons,
        percent,
        totalModules,
        completedModules,
        inProgressModules,
        totalMinutes,
        avgMinutesPerActiveDay,
        activeDays,
        completedLast7Days,
        weeklyVelocity,
        estimatedWeeksLeft,
        currentStreak,
        longestStreak,
        favoritesCount,
        totalAudios: course.totalAudios,
        totalMaterials: course.totalMaterials,
        stageBreakdown,
        last14Days,
      };
    },
    [coursesData.lessonProgress, coursesData.courseActivity]
  );

  const resolveFileUrl = useCallback(async (courseId: string, relativePath: string): Promise<string | null> => {
    const serverId = serverCourseIdMapRef.current.get(courseId);
    if (serverId) {
      return buildLocalServerFileUrl(serverId, relativePath);
    }
    const file = await resolveCourseFile(courseId, relativePath);
    if (!file) return null;
    return URL.createObjectURL(file);
  }, []);

  // --- GLOBAL AUDIO PLAYER ENGINE ---
  useEffect(() => {
    const audio = new Audio();
    audioElRef.current = audio;

    const onTimeUpdate = () => {
      setAudioState((prev) => ({
        ...prev,
        currentTime: audio.currentTime || 0,
        duration: Number.isFinite(audio.duration) ? audio.duration : prev.duration,
      }));
    };
    const onLoadedMetadata = () => {
      setAudioState((prev) => ({
        ...prev,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      }));
    };
    const onPlay = () => setAudioState((prev) => ({ ...prev, isPlaying: true, error: null }));
    const onPause = () => setAudioState((prev) => ({ ...prev, isPlaying: false }));
    const onEnded = () => {
      setAudioState((prev) => {
        if (prev.loop) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return prev;
        }
        if (prev.currentIndex < prev.queue.length - 1) {
          return { ...prev, currentIndex: prev.currentIndex + 1, isPlaying: true };
        }
        return { ...prev, isPlaying: false };
      });
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      if (activeAudioUrlRef.current) {
        safeRevokeObjectUrl(activeAudioUrlRef.current);
        activeAudioUrlRef.current = null;
      }
    };
  }, []);

  // Track listening minutes for Global Audio Player
  useEffect(() => {
    if (!audioState.isPlaying) return;
    const currentTrack = audioState.queue[audioState.currentIndex];
    if (!currentTrack) return;

    const timer = window.setInterval(() => {
      audioListenedSecRef.current += 5;
      if (audioListenedSecRef.current >= 60) {
        const mins = Math.floor(audioListenedSecRef.current / 60);
        audioListenedSecRef.current = audioListenedSecRef.current % 60;
        recordStudyMinutes(currentTrack.courseId, mins);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [audioState.isPlaying, audioState.currentIndex, audioState.queue, recordStudyMinutes]);

  // Load audio source whenever currentIndex or current item changes
  const currentAudioItem =
    audioState.currentIndex >= 0 ? audioState.queue[audioState.currentIndex] : undefined;
  const loadedFileKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) return;
    if (!currentAudioItem) {
      audio.pause();
      audio.removeAttribute('src');
      loadedFileKeyRef.current = null;
      return;
    }

    const key = `${currentAudioItem.courseId}::${currentAudioItem.relativePath}`;
    if (loadedFileKeyRef.current === key) return;

    let cancelled = false;
    (async () => {
      const url = await resolveFileUrl(currentAudioItem.courseId, currentAudioItem.relativePath);
      if (cancelled) {
        safeRevokeObjectUrl(url);
        return;
      }
      if (!url) {
        setAudioState((prev) => ({
          ...prev,
          isPlaying: false,
          error: 'Reconecte a pasta do curso para reproduzir este áudio.',
        }));
        return;
      }
      safeRevokeObjectUrl(activeAudioUrlRef.current);
      activeAudioUrlRef.current = url;
      loadedFileKeyRef.current = key;
      audio.src = url;
      audio.volume = audioState.volume;
      audio.playbackRate = audioState.playbackRate;
      if (audioState.isPlaying) {
        audio.play().catch(() => {
          setAudioState((prev) => ({ ...prev, isPlaying: false }));
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentAudioItem, resolveFileUrl, audioState.isPlaying, audioState.volume, audioState.playbackRate]);

  const persistAudioQueue = useCallback(
    (queue: AudioQueueItem[]) => {
      updateCoursesData((prev) => ({ ...prev, audioQueue: queue }));
    },
    [updateCoursesData]
  );

  const playAudioItem = useCallback(
    (item: AudioQueueItem) => {
      setAudioState((prev) => {
        const existingIdx = prev.queue.findIndex((q) => q.fileId === item.fileId);
        let nextQueue = prev.queue;
        let nextIdx = existingIdx;
        if (existingIdx === -1) {
          nextQueue = [...prev.queue, item];
          nextIdx = nextQueue.length - 1;
          persistAudioQueue(nextQueue);
        }
        return {
          ...prev,
          queue: nextQueue,
          currentIndex: nextIdx,
          isPlaying: true,
          error: null,
        };
      });
      // If same track is already loaded, just play it
      const audio = audioElRef.current;
      if (audio && loadedFileKeyRef.current === `${item.courseId}::${item.relativePath}`) {
        audio.play().catch(() => {});
      }
    },
    [persistAudioQueue]
  );

  const enqueueAudioItem = useCallback(
    (item: AudioQueueItem) => {
      setAudioState((prev) => {
        if (prev.queue.some((q) => q.fileId === item.fileId)) return prev;
        const nextQueue = [...prev.queue, item];
        persistAudioQueue(nextQueue);
        return {
          ...prev,
          queue: nextQueue,
          currentIndex: prev.currentIndex === -1 ? 0 : prev.currentIndex,
        };
      });
    },
    [persistAudioQueue]
  );

  const enqueueModuleAudios = useCallback(
    (courseId: string, stageName: string, mod: CourseModule, playNow = false) => {
      if (mod.audios.length === 0) return;
      const items: AudioQueueItem[] = mod.audios.map((a: CourseFileEntry) => ({
        courseId,
        fileId: a.id,
        name: a.name,
        displayName: a.displayName,
        moduleName: mod.name,
        stageName,
        relativePath: a.relativePath,
      }));
      setAudioState((prev) => {
        const existingIds = new Set(prev.queue.map((q) => q.fileId));
        const toAdd = items.filter((i) => !existingIds.has(i.fileId));
        const nextQueue = [...prev.queue, ...toAdd];
        persistAudioQueue(nextQueue);
        const firstIdx = nextQueue.findIndex((q) => q.fileId === items[0].fileId);
        return {
          ...prev,
          queue: nextQueue,
          currentIndex: playNow ? firstIdx : prev.currentIndex === -1 ? 0 : prev.currentIndex,
          isPlaying: playNow ? true : prev.isPlaying,
          error: null,
        };
      });
    },
    [persistAudioQueue]
  );

  const toggleGlobalAudioPlay = useCallback(() => {
    const audio = audioElRef.current;
    if (!audio || audioState.currentIndex < 0) return;
    if (audioState.isPlaying) {
      audio.pause();
      setAudioState((prev) => ({ ...prev, isPlaying: false }));
    } else {
      setAudioState((prev) => ({ ...prev, isPlaying: true, error: null }));
      if (audio.src) {
        audio.play().catch(() => {});
      }
    }
  }, [audioState.isPlaying, audioState.currentIndex]);

  const nextGlobalAudio = useCallback(() => {
    setAudioState((prev) => {
      if (prev.queue.length === 0) return prev;
      const nextIdx = (prev.currentIndex + 1) % prev.queue.length;
      return { ...prev, currentIndex: nextIdx, isPlaying: true, error: null };
    });
  }, []);

  const prevGlobalAudio = useCallback(() => {
    setAudioState((prev) => {
      if (prev.queue.length === 0) return prev;
      const nextIdx = (prev.currentIndex - 1 + prev.queue.length) % prev.queue.length;
      return { ...prev, currentIndex: nextIdx, isPlaying: true, error: null };
    });
  }, []);

  const selectQueueIndex = useCallback((index: number) => {
    setAudioState((prev) => {
      if (index < 0 || index >= prev.queue.length) return prev;
      return { ...prev, currentIndex: index, isPlaying: true, error: null };
    });
  }, []);

  const removeQueueIndex = useCallback(
    (index: number) => {
      setAudioState((prev) => {
        const nextQueue = prev.queue.filter((_, i) => i !== index);
        persistAudioQueue(nextQueue);
        let nextIdx = prev.currentIndex;
        let nextPlaying = prev.isPlaying;
        if (nextQueue.length === 0) {
          nextIdx = -1;
          nextPlaying = false;
        } else if (index < prev.currentIndex) {
          nextIdx = prev.currentIndex - 1;
        } else if (index === prev.currentIndex) {
          nextIdx = Math.min(index, nextQueue.length - 1);
        }
        return { ...prev, queue: nextQueue, currentIndex: nextIdx, isPlaying: nextPlaying };
      });
    },
    [persistAudioQueue]
  );

  const clearAudioQueue = useCallback(() => {
    const audio = audioElRef.current;
    if (audio) audio.pause();
    persistAudioQueue([]);
    setAudioState((prev) => ({
      ...prev,
      queue: [],
      currentIndex: -1,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      error: null,
    }));
  }, [persistAudioQueue]);

  const seekGlobalAudio = useCallback((seconds: number) => {
    const audio = audioElRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
    setAudioState((prev) => ({ ...prev, currentTime: audio.currentTime }));
  }, []);

  const setGlobalAudioVolume = useCallback((volume: number) => {
    const v = Math.max(0, Math.min(1, volume));
    if (audioElRef.current) audioElRef.current.volume = v;
    setAudioState((prev) => ({ ...prev, volume: v }));
  }, []);

  const setGlobalAudioRate = useCallback((rate: number) => {
    if (audioElRef.current) audioElRef.current.playbackRate = rate;
    setAudioState((prev) => ({ ...prev, playbackRate: rate }));
  }, []);

  const toggleGlobalAudioLoop = useCallback(() => {
    setAudioState((prev) => ({ ...prev, loop: !prev.loop }));
  }, []);

  return (
    <CourseContext.Provider
      value={{
        courses,
        activeCourse,
        activeCourseId,
        setActiveCourseId,
        connectionStatus,
        scanning,
        scanError,
        clearScanError: () => setScanError(null),
        fsaSupported: isFileSystemAccessSupported(),
        localServerAvailable,
        linkCourseViaLocalServer,
        syncLocalServerCourses,
        addCourseViaDirectoryPicker,
        addCourseViaFileList,
        reconnectCourse,
        rescanCourse,
        renameCourse,
        removeCourse,
        getLessonProgress,
        toggleLessonCompleted,
        toggleLessonFavorite,
        updateLessonPosition,
        updateLessonNotes,
        recordStudyMinutes,
        getCourseActivity,
        setCourseDayActivity,
        setLastOpened,
        getLastOpened,
        playbackRate: coursesData.playbackRate || 1,
        setPlaybackRate,
        getModuleStats,
        getStageStats,
        getCourseMetrics,
        resolveFileUrl,
        audioState,
        playAudioItem,
        enqueueAudioItem,
        enqueueModuleAudios,
        toggleGlobalAudioPlay,
        nextGlobalAudio,
        prevGlobalAudio,
        selectQueueIndex,
        removeQueueIndex,
        clearAudioQueue,
        seekGlobalAudio,
        setGlobalAudioVolume,
        setGlobalAudioRate,
        toggleGlobalAudioLoop,
      }}
    >
      {children}
    </CourseContext.Provider>
  );
};

export function useCourses(): CourseContextValue {
  const ctx = useContext(CourseContext);
  if (!ctx) throw new Error('useCourses must be used inside CourseProvider');
  return ctx;
}
