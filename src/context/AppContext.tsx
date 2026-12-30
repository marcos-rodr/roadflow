import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import rawRoadmaps from '../data/roadmaps.json';
import type { Classification, RoadmapsData, RoadmapTopic, RoadmapTrack } from '../types/roadmap';
import { createInitialCoursesData, type CoursesDataState } from '../types/course';
import type {
  AppState,
  BackupSnapshot,
  DailyActivity,
  StudyTask,
  ThemeId,
  TopicProgress,
  TopicStatus,
  UserProfile,
} from '../types/state';
import { applyThemeToDocument, getThemeById, type AppTheme } from '../themes/themes';
import {
  createInitialState,
  createSnapshot,
  listSnapshots,
  loadAppState,
  saveAppState,
} from '../db/storage';
import { calculateStreaks, getLastNDays, getTodayKey } from '../utils/date';
import { exportBackupJson, mergeAppStates } from '../utils/export';
import { applyPendingCourseSeeds } from '../data/cimvInitialProgress';

const baseRoadmaps = rawRoadmaps as RoadmapsData;

export interface TrackStats {
  total: number;
  completed: number;
  studying: number;
  review: number;
  percent: number;
  recommendedTotal: number;
  recommendedDone: number;
}

export interface GlobalStats {
  totalTopics: number;
  completedTopics: number;
  percent: number;
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalMinutes: number;
  weeklyVelocity: number;
  estimatedWeeksLeft: number | null;
}

interface TimerState {
  running: boolean;
  secondsLeft: number;
  mode: 'focus' | 'break';
  focusMinutes: number;
  activeTopicId?: string;
  activeTrackId?: string;
}

interface AppContextValue {
  loaded: boolean;
  state: AppState;
  allTracks: RoadmapTrack[];
  snapshots: BackupSnapshot[];
  getTopicProgress: (topicId: string) => TopicProgress;
  setTopicStatus: (topicId: string, trackId: string, status: TopicStatus) => void;
  updateTopicDetails: (topicId: string, patch: Partial<TopicProgress>) => void;
  toggleSubtopic: (topicId: string, subtopic: string) => void;
  togglePinTopic: (topicId: string) => void;
  logActivity: (
    dateKey: string,
    trackId: string,
    delta: { topics?: number; minutes?: number; sessions?: number },
    overwrite?: boolean
  ) => void;
  addTask: (title: string, topicId?: string, trackId?: string) => void;
  toggleTask: (taskId: string) => void;
  deleteTask: (taskId: string) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  activeTheme: AppTheme;
  setTheme: (themeId: ThemeId) => void;
  addCustomTrack: (track: RoadmapTrack) => void;
  addCustomTopic: (trackId: string, blockId: string, topic: RoadmapTopic) => void;
  updateCoursesData: (updater: (prev: CoursesDataState) => CoursesDataState) => void;
  triggerManualBackup: () => void;
  applyImportedBackup: (incoming: AppState, mode: 'replace' | 'merge') => Promise<void>;
  restoreFromSnapshot: (snapshot: BackupSnapshot) => Promise<void>;
  resetAllProgress: () => Promise<void>;
  getTrackStats: (track: RoadmapTrack) => TrackStats;
  globalStats: GlobalStats;
  timer: TimerState;
  startTimer: (topicId?: string, trackId?: string) => void;
  pauseTimer: () => void;
  resetTimer: (minutes?: number) => void;
  switchTimerMode: (mode: 'focus' | 'break') => void;
  finishTimerSession: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_PROGRESS: TopicProgress = {
  status: 'pending',
  completedSubtopics: [],
  notes: '',
  links: [],
  pinned: false,
  updatedAt: '',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<AppState>(createInitialState);
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const saveTimerRef = useRef<number | null>(null);

  const [timer, setTimer] = useState<TimerState>({
    running: false,
    secondsLeft: 25 * 60,
    mode: 'focus',
    focusMinutes: 25,
  });

  useEffect(() => {
    (async () => {
      const [initial, snaps] = await Promise.all([loadAppState(), listSnapshots()]);
      setState(applyPendingCourseSeeds(initial));
      setSnapshots(snaps);
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveAppState(state);
    }, 200);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, loaded]);

  const activeTheme = useMemo(
    () => getThemeById(state.profile.theme, state.profile.darkMode),
    [state.profile.theme, state.profile.darkMode]
  );

  useEffect(() => {
    applyThemeToDocument(activeTheme);
  }, [activeTheme]);

  const setTheme = (themeId: ThemeId) => {
    const next = getThemeById(themeId, state.profile.darkMode);
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        theme: next.id,
        darkMode: next.category === 'dark',
      },
    }));
  };

  // Pomodoro tick
  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => {
      setTimer((prev) => {
        if (prev.secondsLeft <= 1) {
          return { ...prev, running: false, secondsLeft: 0 };
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer.running]);

  const allTracks = useMemo<RoadmapTrack[]>(() => {
    return [...baseRoadmaps.tracks, ...state.customTracks];
  }, [state.customTracks]);

  const getTopicProgress = (topicId: string): TopicProgress => {
    return state.progress[topicId] || DEFAULT_PROGRESS;
  };

  const logActivity = (
    dateKey: string,
    trackId: string,
    delta: { topics?: number; minutes?: number; sessions?: number },
    overwrite = false
  ) => {
    setState((prev) => {
      const existing: DailyActivity = prev.activity[dateKey] || {
        date: dateKey,
        topicsCompleted: 0,
        sessions: 0,
        minutes: 0,
        byTrack: {},
      };
      const prevTrack = existing.byTrack[trackId] || { topics: 0, minutes: 0, sessions: 0 };
      const nextTopics = overwrite
        ? Math.max(0, delta.topics ?? existing.topicsCompleted)
        : Math.max(0, existing.topicsCompleted + (delta.topics || 0));
      const nextMinutes = overwrite
        ? Math.max(0, delta.minutes ?? existing.minutes)
        : Math.max(0, existing.minutes + (delta.minutes || 0));
      const nextSessions = overwrite
        ? Math.max(0, delta.sessions ?? existing.sessions)
        : Math.max(0, existing.sessions + (delta.sessions || 0));

      return {
        ...prev,
        activity: {
          ...prev.activity,
          [dateKey]: {
            date: dateKey,
            topicsCompleted: nextTopics,
            minutes: nextMinutes,
            sessions: nextSessions,
            byTrack: {
              ...existing.byTrack,
              [trackId]: overwrite
                ? prevTrack
                : {
                    topics: Math.max(0, prevTrack.topics + (delta.topics || 0)),
                    minutes: Math.max(0, prevTrack.minutes + (delta.minutes || 0)),
                    sessions: Math.max(0, prevTrack.sessions + (delta.sessions || 0)),
                  },
            },
          },
        },
      };
    });
  };

  const setTopicStatus = (topicId: string, trackId: string, status: TopicStatus) => {
    const prevStatus = state.progress[topicId]?.status || 'pending';
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        [topicId]: {
          ...(prev.progress[topicId] || DEFAULT_PROGRESS),
          status,
          updatedAt: nowIso,
        },
      },
    }));

    if (prevStatus !== 'completed' && status === 'completed') {
      logActivity(getTodayKey(), trackId, { topics: 1, sessions: 1 });
    }
  };

  const updateTopicDetails = (topicId: string, patch: Partial<TopicProgress>) => {
    setState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        [topicId]: {
          ...(prev.progress[topicId] || DEFAULT_PROGRESS),
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const toggleSubtopic = (topicId: string, subtopic: string) => {
    setState((prev) => {
      const current = prev.progress[topicId] || DEFAULT_PROGRESS;
      const exists = current.completedSubtopics.includes(subtopic);
      const nextSubs = exists
        ? current.completedSubtopics.filter((s) => s !== subtopic)
        : [...current.completedSubtopics, subtopic];
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [topicId]: {
            ...current,
            completedSubtopics: nextSubs,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const togglePinTopic = (topicId: string) => {
    setState((prev) => {
      const current = prev.progress[topicId] || DEFAULT_PROGRESS;
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [topicId]: {
            ...current,
            pinned: !current.pinned,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const addTask = (title: string, topicId?: string, trackId?: string) => {
    const newTask: StudyTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      topicId,
      trackId,
      done: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
  };

  const toggleTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
    }));
  };

  const deleteTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const updateProfile = (patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  const addCustomTrack = (track: RoadmapTrack) => {
    setState((prev) => ({
      ...prev,
      customTracks: [...prev.customTracks, { ...track, isCustom: true }],
    }));
  };

  const addCustomTopic = (trackId: string, blockId: string, topic: RoadmapTopic) => {
    setState((prev) => {
      const isCustom = prev.customTracks.some((t) => t.id === trackId);
      if (isCustom) {
        return {
          ...prev,
          customTracks: prev.customTracks.map((tr) =>
            tr.id === trackId
              ? {
                  ...tr,
                  blocks: tr.blocks.map((bl) =>
                    bl.id === blockId ? { ...bl, topics: [...bl.topics, topic] } : bl
                  ),
                }
              : tr
          ),
        };
      }
      // If adding to built-in track, clone it into customTracks or store as custom block
      const builtIn = baseRoadmaps.tracks.find((t) => t.id === trackId);
      if (!builtIn) return prev;
      const cloned: RoadmapTrack = {
        ...JSON.parse(JSON.stringify(builtIn)),
        isCustom: true,
      };
      cloned.blocks = cloned.blocks.map((bl) =>
        bl.id === blockId ? { ...bl, topics: [...bl.topics, topic] } : bl
      );
      return {
        ...prev,
        customTracks: [...prev.customTracks, cloned],
      };
    });
  };

  const triggerManualBackup = () => {
    exportBackupJson(state);
    setState((prev) => ({
      ...prev,
      lastManualBackupAt: new Date().toISOString(),
    }));
  };

  const refreshSnapshots = async () => {
    const snaps = await listSnapshots();
    setSnapshots(snaps);
  };

  const applyImportedBackup = async (incoming: AppState, mode: 'replace' | 'merge') => {
    await createSnapshot('Antes de importar backup', state);
    if (mode === 'replace') {
      setState(applyPendingCourseSeeds(incoming));
    } else {
      setState((prev) => applyPendingCourseSeeds(mergeAppStates(prev, incoming)));
    }
    await refreshSnapshots();
  };

  const restoreFromSnapshot = async (snapshot: BackupSnapshot) => {
    await createSnapshot('Antes de restaurar snapshot', state);
    setState(snapshot.state);
    await refreshSnapshots();
  };

  const resetAllProgress = async () => {
    await createSnapshot('Antes de zerar progresso', state);
    setState((prev) => ({
      ...createInitialState(),
      profile: prev.profile,
      customTracks: prev.customTracks,
    }));
    await refreshSnapshots();
  };

  const getTrackStats = (track: RoadmapTrack): TrackStats => {
    const topics = track.blocks.flatMap((b) => b.topics);
    let completed = 0;
    let studying = 0;
    let review = 0;
    let recommendedTotal = 0;
    let recommendedDone = 0;

    for (const topic of topics) {
      const prog = state.progress[topic.id];
      const cls: Classification = prog?.customClassification || topic.classification;
      const status = prog?.status || 'pending';

      if (status === 'completed') completed++;
      else if (status === 'studying') studying++;
      else if (status === 'review') review++;

      if (cls === 'Recomendado') {
        recommendedTotal++;
        if (status === 'completed') recommendedDone++;
      }
    }

    const total = topics.length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      total,
      completed,
      studying,
      review,
      percent,
      recommendedTotal,
      recommendedDone,
    };
  };

  const globalStats = useMemo<GlobalStats>(() => {
    let totalTopics = 0;
    let completedTopics = 0;
    for (const tr of allTracks) {
      const st = getTrackStats(tr);
      totalTopics += st.total;
      completedTopics += st.completed;
    }
    const percent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    const { currentStreak, longestStreak, totalActiveDays } = calculateStreaks(state.activity);
    const totalMinutes = Object.values(state.activity).reduce((acc, a) => acc + (a.minutes || 0), 0);

    const last28 = getLastNDays(28);
    const completedLast28 = last28.reduce(
      (acc, d) => acc + (state.activity[d]?.topicsCompleted || 0),
      0
    );
    const weeklyVelocity = Number((completedLast28 / 4).toFixed(1));
    const remaining = Math.max(0, totalTopics - completedTopics);
    const estimatedWeeksLeft =
      weeklyVelocity > 0 ? Math.ceil(remaining / weeklyVelocity) : null;

    return {
      totalTopics,
      completedTopics,
      percent,
      currentStreak,
      longestStreak,
      totalActiveDays,
      totalMinutes,
      weeklyVelocity,
      estimatedWeeksLeft,
    };
  }, [allTracks, state.progress, state.activity]);

  const startTimer = (topicId?: string, trackId?: string) => {
    setTimer((prev) => ({
      ...prev,
      running: true,
      activeTopicId: topicId ?? prev.activeTopicId,
      activeTrackId: trackId ?? prev.activeTrackId,
    }));
  };

  const pauseTimer = () => setTimer((prev) => ({ ...prev, running: false }));

  const resetTimer = (minutes?: number) => {
    setTimer((prev) => {
      const mins = minutes ?? (prev.mode === 'focus' ? prev.focusMinutes : 5);
      return {
        ...prev,
        running: false,
        focusMinutes: prev.mode === 'focus' && minutes ? minutes : prev.focusMinutes,
        secondsLeft: mins * 60,
      };
    });
  };

  const switchTimerMode = (mode: 'focus' | 'break') => {
    setTimer((prev) => ({
      ...prev,
      running: false,
      mode,
      secondsLeft: (mode === 'focus' ? prev.focusMinutes : 5) * 60,
    }));
  };

  const finishTimerSession = () => {
    const elapsedSeconds =
      (timer.mode === 'focus' ? timer.focusMinutes * 60 : 5 * 60) - timer.secondsLeft;
    const mins = Math.max(1, Math.round(elapsedSeconds / 60) || timer.focusMinutes);
    const trackId = timer.activeTrackId || allTracks[0]?.id || 'frontend';
    logActivity(getTodayKey(), trackId, { minutes: mins, sessions: 1 });
    resetTimer();
  };

  const updateCoursesData = (updater: (prev: CoursesDataState) => CoursesDataState) => {
    setState((prev) =>
      applyPendingCourseSeeds({
        ...prev,
        coursesData: updater(prev.coursesData || createInitialCoursesData()),
      })
    );
  };

  return (
    <AppContext.Provider
      value={{
        loaded,
        state,
        allTracks,
        snapshots,
        getTopicProgress,
        setTopicStatus,
        updateTopicDetails,
        toggleSubtopic,
        togglePinTopic,
        logActivity,
        addTask,
        toggleTask,
        deleteTask,
        updateProfile,
        activeTheme,
        setTheme,
        addCustomTrack,
        addCustomTopic,
        updateCoursesData,
        triggerManualBackup,
        applyImportedBackup,
        restoreFromSnapshot,
        resetAllProgress,
        getTrackStats,
        globalStats,
        timer,
        startTimer,
        pauseTimer,
        resetTimer,
        switchTimerMode,
        finishTimerSession,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
