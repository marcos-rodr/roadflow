import type { RoadmapTrack } from '../types/roadmap';
import type { AppState } from '../types/state';
import { getTodayKey } from './date';

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(state: AppState): string {
  const today = getTodayKey();
  const filename = `roadflow-backup-${today}.json`;
  const payload = {
    app: 'RoadFlow',
    exportedAt: new Date().toISOString(),
    ...state,
  };
  downloadFile(filename, JSON.stringify(payload, null, 2), 'application/json');
  return filename;
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  state?: AppState;
  summary?: {
    completedTopics: number;
    studyingTopics: number;
    activeDays: number;
    tasksCount: number;
    customTracksCount: number;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  try {
    const data = JSON.parse(rawText);
    if (!data || typeof data !== 'object') {
      return { valid: false, error: 'Arquivo JSON inválido.' };
    }
    if (typeof data.schemaVersion !== 'number' || !data.progress || !data.profile) {
      return {
        valid: false,
        error: 'Estrutura não reconhecida. Certifique-se de importar um backup gerado pelo RoadFlow.',
      };
    }

    const progressEntries = Object.values(data.progress as Record<string, { status?: string }>);
    const completedTopics = progressEntries.filter((p) => p.status === 'completed').length;
    const studyingTopics = progressEntries.filter((p) => p.status === 'studying').length;
    const activeDays = Object.keys(data.activity || {}).length;
    const tasksCount = Array.isArray(data.tasks) ? data.tasks.length : 0;
    const customTracksCount = Array.isArray(data.customTracks) ? data.customTracks.length : 0;

    return {
      valid: true,
      state: {
        schemaVersion: data.schemaVersion,
        profile: data.profile,
        progress: data.progress || {},
        activity: data.activity || {},
        tasks: Array.isArray(data.tasks) ? data.tasks : [],
        customTracks: Array.isArray(data.customTracks) ? data.customTracks : [],
        coursesData: data.coursesData,
        lastManualBackupAt: data.lastManualBackupAt,
        lastModifiedAt: data.lastModifiedAt || new Date().toISOString(),
      },
      summary: {
        completedTopics,
        studyingTopics,
        activeDays,
        tasksCount,
        customTracksCount,
      },
    };
  } catch {
    return { valid: false, error: 'Não foi possível ler o JSON. Verifique se o arquivo está corrompido.' };
  }
}

export function mergeAppStates(current: AppState, incoming: AppState): AppState {
  const mergedProgress = { ...current.progress };
  for (const [topicId, incProg] of Object.entries(incoming.progress)) {
    const curProg = mergedProgress[topicId];
    if (!curProg || incProg.updatedAt > curProg.updatedAt) {
      mergedProgress[topicId] = incProg;
    }
  }

  const mergedActivity = { ...current.activity };
  for (const [dateKey, incAct] of Object.entries(incoming.activity)) {
    const curAct = mergedActivity[dateKey];
    if (!curAct) {
      mergedActivity[dateKey] = incAct;
    } else {
      mergedActivity[dateKey] = {
        date: dateKey,
        topicsCompleted: Math.max(curAct.topicsCompleted, incAct.topicsCompleted),
        sessions: Math.max(curAct.sessions, incAct.sessions),
        minutes: Math.max(curAct.minutes, incAct.minutes),
        byTrack: { ...curAct.byTrack, ...incAct.byTrack },
      };
    }
  }

  const taskMap = new Map(current.tasks.map((t) => [t.id, t]));
  for (const t of incoming.tasks) {
    if (!taskMap.has(t.id)) taskMap.set(t.id, t);
  }

  const customTrackMap = new Map(current.customTracks.map((tr) => [tr.id, tr]));
  for (const tr of incoming.customTracks) {
    if (!customTrackMap.has(tr.id)) customTrackMap.set(tr.id, tr);
  }

  const mergedCoursesData = (() => {
    if (!incoming.coursesData) return current.coursesData;
    if (!current.coursesData) return incoming.coursesData;
    const courseMap = new Map(current.coursesData.courses.map((c) => [c.id, c]));
    for (const c of incoming.coursesData.courses || []) {
      if (!courseMap.has(c.id)) courseMap.set(c.id, c);
    }
    const mergedLessonProgress = { ...current.coursesData.lessonProgress };
    for (const [lid, lp] of Object.entries(incoming.coursesData.lessonProgress || {})) {
      const cur = mergedLessonProgress[lid];
      if (!cur || lp.updatedAt > cur.updatedAt) {
        mergedLessonProgress[lid] = lp;
      }
    }
    const mergedCourseActivity = { ...current.coursesData.courseActivity };
    for (const [cid, days] of Object.entries(incoming.coursesData.courseActivity || {})) {
      mergedCourseActivity[cid] = { ...(mergedCourseActivity[cid] || {}), ...days };
    }
    return {
      ...current.coursesData,
      courses: Array.from(courseMap.values()),
      lessonProgress: mergedLessonProgress,
      courseActivity: mergedCourseActivity,
      lastOpenedByCourse: {
        ...current.coursesData.lastOpenedByCourse,
        ...(incoming.coursesData.lastOpenedByCourse || {}),
      },
      appliedHistoricalSeeds: {
        ...(current.coursesData.appliedHistoricalSeeds || {}),
        ...(incoming.coursesData.appliedHistoricalSeeds || {}),
      },
    };
  })();

  return {
    ...current,
    progress: mergedProgress,
    activity: mergedActivity,
    tasks: Array.from(taskMap.values()),
    customTracks: Array.from(customTrackMap.values()),
    coursesData: mergedCoursesData,
    lastModifiedAt: new Date().toISOString(),
  };
}

export function exportMarkdownReport(tracks: RoadmapTrack[], state: AppState): void {
  const lines: string[] = [
    `# Relatório de Progresso — RoadFlow`,
    `Usuário: **${state.profile.name}** | Data: ${getTodayKey()}`,
    '',
  ];

  for (const track of tracks) {
    const allTopics = track.blocks.flatMap((b) => b.topics);
    const doneCount = allTopics.filter((t) => state.progress[t.id]?.status === 'completed').length;
    const pct = allTopics.length ? Math.round((doneCount / allTopics.length) * 100) : 0;

    lines.push(`## ${track.name} (${doneCount}/${allTopics.length} — ${pct}%)`);
    lines.push('');
    for (const block of track.blocks) {
      lines.push(`### ${block.title}`);
      for (const topic of block.topics) {
        const prog = state.progress[topic.id];
        const status = prog?.status || 'pending';
        const mark = status === 'completed' ? 'x' : status === 'studying' ? '/' : ' ';
        const badge = prog?.customClassification || topic.classification;
        const rType = topic.resourceType ? ` [${topic.resourceType}]` : '';
        lines.push(`- [${mark}] **${topic.title}** (${badge}${rType})`);
        if (prog?.notes?.trim()) {
          lines.push(`  > ${prog.notes.trim().replace(/\n/g, '\n  > ')}`);
        }
      }
      lines.push('');
    }
  }

  downloadFile(`roadflow-relatorio-${getTodayKey()}.md`, lines.join('\n'), 'text/markdown');
}

export function exportCsvReport(tracks: RoadmapTrack[], state: AppState): void {
  const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const rows = [
    ['Trilha', 'Bloco', 'Tópico', 'Classificação', 'Tipo', 'Status', 'Anotações'].map(escape).join(','),
  ];

  for (const track of tracks) {
    for (const block of track.blocks) {
      for (const topic of block.topics) {
        const prog = state.progress[topic.id];
        rows.push(
          [
            track.name,
            block.title,
            topic.title,
            prog?.customClassification || topic.classification,
            topic.resourceType || '',
            prog?.status || 'pending',
            prog?.notes || '',
          ]
            .map(escape)
            .join(',')
        );
      }
    }
  }

  downloadFile(`roadflow-relatorio-${getTodayKey()}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
}
