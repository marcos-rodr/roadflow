import type { CourseDailyActivity, CourseLessonProgress, LocalCourse } from '../types/course';
import type { AppState, DailyActivity } from '../types/state';

export const CIMV_SEED_VERSION = 'cimv-2026-12-29-v2';

/**
 * Histórico real do curso CIMV 5.0 extraído do Mapa de Atividade anterior:
 * - 109 registros de aulas no heatmap
 * - 104 dias ativos (de 28/07/2026 até 28/12/2026)
 * - Pico de 2 aulas/dia (28/07, 16/08, 19/08, 31/08 e 01/09)
 * - Melhor sequência: 10 dias consecutivos (18/10 a 27/10)
 * - Distribuição por dia da semana: Dom 17, Seg 19, Ter 17, Qua 19, Qui 10, Sex 14, Sáb 13
 */
export const CIMV_HISTORICAL_ACTIVITY: Record<string, number> = {
  '2026-07-28': 2,
  '2026-07-29': 1,
  '2026-07-30': 1,
  '2026-07-31': 1,
  '2026-08-01': 1,
  '2026-08-03': 1,
  '2026-08-08': 1,
  '2026-08-11': 1,
  '2026-08-14': 1,
  '2026-08-16': 2,
  '2026-08-19': 2,
  '2026-08-20': 1,
  '2026-08-23': 1,
  '2026-08-24': 1,
  '2026-08-26': 1,
  '2026-08-28': 1,
  '2026-08-31': 2,
  '2026-09-01': 2,
  '2026-09-02': 1,
  '2026-09-03': 1,
  '2026-09-05': 1,
  '2026-09-06': 1,
  '2026-09-07': 1,
  '2026-09-08': 1,
  '2026-09-09': 1,
  '2026-09-11': 1,
  '2026-09-12': 1,
  '2026-09-13': 1,
  '2026-09-15': 1,
  '2026-09-16': 1,
  '2026-09-17': 1,
  '2026-09-18': 1,
  '2026-09-19': 1,
  '2026-09-20': 1,
  '2026-09-21': 1,
  '2026-09-23': 1,
  '2026-09-24': 1,
  '2026-09-25': 1,
  '2026-09-26': 1,
  '2026-09-27': 1,
  '2026-09-30': 1,
  '2026-10-05': 1,
  '2026-10-10': 1,
  '2026-10-12': 1,
  '2026-10-13': 1,
  '2026-10-14': 1,
  '2026-10-18': 1,
  '2026-10-19': 1,
  '2026-10-20': 1,
  '2026-10-21': 1,
  '2026-10-22': 1,
  '2026-10-23': 1,
  '2026-10-24': 1,
  '2026-10-25': 1,
  '2026-10-26': 1,
  '2026-10-27': 1,
  '2026-10-29': 1,
  '2026-10-30': 1,
  '2026-10-31': 1,
  '2026-11-01': 1,
  '2026-11-02': 1,
  '2026-11-03': 1,
  '2026-11-04': 1,
  '2026-11-05': 1,
  '2026-11-06': 1,
  '2026-11-08': 1,
  '2026-11-09': 1,
  '2026-11-10': 1,
  '2026-11-11': 1,
  '2026-11-12': 1,
  '2026-11-14': 1,
  '2026-11-15': 1,
  '2026-11-16': 1,
  '2026-11-18': 1,
  '2026-11-20': 1,
  '2026-11-22': 1,
  '2026-11-23': 1,
  '2026-11-24': 1,
  '2026-11-25': 1,
  '2026-11-27': 1,
  '2026-11-28': 1,
  '2026-11-29': 1,
  '2026-11-30': 1,
  '2026-12-01': 1,
  '2026-12-02': 1,
  '2026-12-06': 1,
  '2026-12-07': 1,
  '2026-12-08': 1,
  '2026-12-09': 1,
  '2026-12-11': 1,
  '2026-12-12': 1,
  '2026-12-14': 1,
  '2026-12-15': 1,
  '2026-12-16': 1,
  '2026-12-18': 1,
  '2026-12-20': 1,
  '2026-12-21': 1,
  '2026-12-22': 1,
  '2026-12-23': 1,
  '2026-12-24': 1,
  '2026-12-25': 1,
  '2026-12-26': 1,
  '2026-12-27': 1,
  '2026-12-28': 1,
};

/**
 * Progresso real por módulo dentro da etapa "01 - Fundação":
 * - Módulo 00: 5 de 5 (todas)
 * - Módulo 01: 9 de 9 (todas)
 * - Módulo 02: 9 de 9 (todas)
 * - Módulo 03: 9 de 9 (todas)
 * - Módulo 04: 8 de 8 (todas)
 * - Módulo 05: 8 de 8 (todas)
 * - Módulo 06: 10 de 10 (todas)
 * - Módulo 07: 3 de 8 (primeiras 3)
 * - Módulo 08+: 0 concluídas
 * - Demais etapas (02 - Mineração em diante): 0 concluídas
 */
const FUNDACAO_COMPLETED_BY_MODULE: Record<number, number | 'all'> = {
  0: 'all',
  1: 'all',
  2: 'all',
  3: 'all',
  4: 'all',
  5: 'all',
  6: 'all',
  7: 3,
};

const CIMV_COURSE_PATTERN = /cimv|mairo|vergara/i;

export function isCimvCourse(course: LocalCourse): boolean {
  return (
    CIMV_COURSE_PATTERN.test(course.id) ||
    CIMV_COURSE_PATTERN.test(course.name) ||
    CIMV_COURSE_PATTERN.test(course.folderName)
  );
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isFundacaoStage(stageName: string, stageIndex: number): boolean {
  const norm = normalizeText(stageName);
  return norm.includes('fundacao') || /^0*1\b/.test(norm) || stageIndex === 0;
}

function extractModuleNumber(modName: string): number | null {
  const norm = normalizeText(modName);
  const match = norm.match(/modulo\s*0*(\d+)/) || norm.match(/^0*(\d+)\b/);
  return match ? Number(match[1]) : null;
}

/**
 * Expands the historical daily counts into a chronological list of dateKeys
 * (from 2026-07-28 to 2026-12-28).
 */
export function getCimvLessonCompletionDates(): string[] {
  const dates: string[] = [];
  const sortedEntries = Object.entries(CIMV_HISTORICAL_ACTIVITY).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  for (const [dateKey, count] of sortedEntries) {
    for (let i = 0; i < count; i++) {
      dates.push(dateKey);
    }
  }
  return dates;
}

const DEFAULT_PROGRESS: CourseLessonProgress = {
  completed: false,
  favorite: false,
  lastPositionSec: 0,
  watchedMinutes: 0,
  notes: '',
  updatedAt: '',
};

/**
 * Applies the historical CIMV heatmap and marks only the exact completed modules/lessons
 * (01 - Fundação: Módulos 00 a 06 completos + 3 primeiras aulas do Módulo 07),
 * clearing any extra lessons from older seeds and mirroring activity into the global heatmap.
 */
export function applyCimvHistoricalProgress(state: AppState, course: LocalCourse): AppState {
  const coursesData = state.coursesData;
  if (!coursesData) return state;

  const trackKey = `course:${course.id}`;
  const prevCourseDays = coursesData.courseActivity[course.id] || {};
  const nextCourseDays: Record<string, CourseDailyActivity> = { ...prevCourseDays };
  const nextGlobalActivity: Record<string, DailyActivity> = { ...state.activity };

  // 1. Fill course heatmap days and mirror exact deltas into global RoadFlow activity
  for (const [dateKey, targetLessons] of Object.entries(CIMV_HISTORICAL_ACTIVITY)) {
    const prevDay = prevCourseDays[dateKey];
    const nextLessons = Math.max(prevDay?.lessonsCompleted || 0, targetLessons);
    const nextSessions = Math.max(prevDay?.sessions || 0, targetLessons);
    const nextMinutes = prevDay?.minutes || 0;

    nextCourseDays[dateKey] = {
      date: dateKey,
      lessonsCompleted: nextLessons,
      minutes: nextMinutes,
      sessions: nextSessions,
    };

    const existingGlobal: DailyActivity = nextGlobalActivity[dateKey] || {
      date: dateKey,
      topicsCompleted: 0,
      sessions: 0,
      minutes: 0,
      byTrack: {},
    };
    const prevTrack = existingGlobal.byTrack[trackKey] || { topics: 0, minutes: 0, sessions: 0 };
    const nextTrackTopics = Math.max(prevTrack.topics, nextLessons);
    const nextTrackSessions = Math.max(prevTrack.sessions, nextSessions);
    const deltaTopics = nextTrackTopics - prevTrack.topics;
    const deltaSessions = nextTrackSessions - prevTrack.sessions;

    if (deltaTopics !== 0 || deltaSessions !== 0 || !nextGlobalActivity[dateKey]) {
      nextGlobalActivity[dateKey] = {
        date: dateKey,
        topicsCompleted: Math.max(0, existingGlobal.topicsCompleted + deltaTopics),
        sessions: Math.max(0, existingGlobal.sessions + deltaSessions),
        minutes: existingGlobal.minutes,
        byTrack: {
          ...existingGlobal.byTrack,
          [trackKey]: {
            topics: nextTrackTopics,
            minutes: prevTrack.minutes,
            sessions: nextTrackSessions,
          },
        },
      };
    }
  }

  // 2. Collect exact completed lessons (01 - Fundação: Módulos 00..06 + first 3 of Módulo 07)
  //    and uncompleted lessons (to clean up any extra lessons marked by v1).
  const completedLessonIds: string[] = [];
  const uncompletedLessonIds: string[] = [];
  let nextTargetToOpen: { stageId: string; moduleId: string; lessonId: string } | null = null;

  course.stages.forEach((stage, stageIdx) => {
    const inFundacao = isFundacaoStage(stage.name, stageIdx);
    const hasNumberedModules =
      inFundacao && stage.modules.some((m) => extractModuleNumber(m.name) !== null);

    stage.modules.forEach((mod, modIdx) => {
      let limit = 0;
      if (inFundacao) {
        const modNum = hasNumberedModules ? extractModuleNumber(mod.name) : modIdx;
        const rule = modNum !== null ? FUNDACAO_COMPLETED_BY_MODULE[modNum] : undefined;
        if (rule === 'all') {
          limit = mod.lessons.length;
        } else if (typeof rule === 'number') {
          limit = Math.min(rule, mod.lessons.length);
        }
      }

      mod.lessons.forEach((lesson, lessonIdx) => {
        if (lessonIdx < limit) {
          completedLessonIds.push(lesson.id);
        } else {
          uncompletedLessonIds.push(lesson.id);
          if (!nextTargetToOpen && inFundacao) {
            nextTargetToOpen = {
              stageId: stage.id,
              moduleId: mod.id,
              lessonId: lesson.id,
            };
          }
        }
      });
    });
  });

  // Spread completion timestamps chronologically across 2026-07-28 .. 2026-12-28
  const completionDates = getCimvLessonCompletionDates();
  const nextLessonProgress: Record<string, CourseLessonProgress> = {
    ...coursesData.lessonProgress,
  };

  const totalCompleted = completedLessonIds.length;
  for (let i = 0; i < totalCompleted; i++) {
    const lessonId = completedLessonIds[i];
    const dateIdx =
      totalCompleted <= 1
        ? 0
        : Math.round((i / (totalCompleted - 1)) * (completionDates.length - 1));
    const dateKey = completionDates[dateIdx] || '2026-12-28';
    const completedIso = `${dateKey}T12:00:00.000Z`;
    const prevProg = nextLessonProgress[lessonId] || DEFAULT_PROGRESS;
    nextLessonProgress[lessonId] = {
      ...prevProg,
      completed: true,
      completedAt: completedIso,
      updatedAt: prevProg.updatedAt || completedIso,
    };
  }

  for (const lessonId of uncompletedLessonIds) {
    const prevProg = nextLessonProgress[lessonId];
    if (prevProg?.completed) {
      nextLessonProgress[lessonId] = {
        ...prevProg,
        completed: false,
        completedAt: undefined,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  // 3. Point "Continuar de onde parou" to Módulo 07, aula 4 (next pending lesson)
  const nextLastOpened = { ...coursesData.lastOpenedByCourse };
  if (nextTargetToOpen) {
    const target: { stageId: string; moduleId: string; lessonId: string } = nextTargetToOpen;
    nextLastOpened[course.id] = {
      stageId: target.stageId,
      moduleId: target.moduleId,
      lessonId: target.lessonId,
      mode: 'video',
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    ...state,
    activity: nextGlobalActivity,
    coursesData: {
      ...coursesData,
      lessonProgress: nextLessonProgress,
      courseActivity: {
        ...coursesData.courseActivity,
        [course.id]: nextCourseDays,
      },
      lastOpenedByCourse: nextLastOpened,
      appliedHistoricalSeeds: {
        ...(coursesData.appliedHistoricalSeeds || {}),
        [course.id]: CIMV_SEED_VERSION,
      },
    },
  };
}

/**
 * Checks all loaded courses and applies the CIMV historical seed once per matching course.
 * Returns the original state reference unchanged if no course needs seeding.
 */
export function applyPendingCourseSeeds(state: AppState): AppState {
  const coursesData = state.coursesData;
  if (!coursesData || coursesData.courses.length === 0) return state;

  let nextState = state;
  let changed = false;

  for (const course of coursesData.courses) {
    if (!isCimvCourse(course)) continue;
    if (nextState.coursesData?.appliedHistoricalSeeds?.[course.id] === CIMV_SEED_VERSION) {
      continue;
    }
    nextState = applyCimvHistoricalProgress(nextState, course);
    changed = true;
  }

  return changed ? nextState : state;
}
