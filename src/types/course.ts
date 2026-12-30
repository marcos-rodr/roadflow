export type CourseFileKind = 'video' | 'audio' | 'pdf' | 'document' | 'image' | 'other';

export interface CourseFileEntry {
  id: string;
  name: string;
  displayName: string;
  relativePath: string;
  kind: CourseFileKind;
  ext: string;
  size: number;
  subFolder?: string;
}

export interface CourseModule {
  id: string;
  order: number;
  name: string;
  stageId: string;
  lessons: CourseFileEntry[];
  materials: CourseFileEntry[];
  audios: CourseFileEntry[];
}

export interface CourseStage {
  id: string;
  order: number;
  name: string;
  modules: CourseModule[];
}

export interface LocalCourse {
  id: string;
  name: string;
  folderName: string;
  localPath?: string;
  addedAt: string;
  lastScannedAt: string;
  totalLessons: number;
  totalAudios: number;
  totalMaterials: number;
  stages: CourseStage[];
  sourceType: 'local-server' | 'fsa' | 'webkitdirectory';
}

export interface CourseLessonProgress {
  completed: boolean;
  completedAt?: string;
  favorite: boolean;
  lastPositionSec: number;
  durationSec?: number;
  watchedMinutes: number;
  notes: string;
  updatedAt: string;
}

export interface CourseDailyActivity {
  date: string; // YYYY-MM-DD
  lessonsCompleted: number;
  minutes: number;
  sessions: number;
}

export interface CourseLastOpened {
  stageId: string;
  moduleId: string;
  lessonId?: string;
  mode?: 'video' | 'dual' | 'materials';
  updatedAt: string;
}

export interface AudioQueueItem {
  courseId: string;
  fileId: string;
  name: string;
  displayName: string;
  moduleName: string;
  stageName: string;
  relativePath: string;
}

export interface CoursesDataState {
  courses: LocalCourse[];
  activeCourseId?: string;
  lessonProgress: Record<string, CourseLessonProgress>;
  courseActivity: Record<string, Record<string, CourseDailyActivity>>;
  lastOpenedByCourse: Record<string, CourseLastOpened>;
  audioQueue: AudioQueueItem[];
  playbackRate: number;
  appliedHistoricalSeeds?: Record<string, string>;
}

export function createInitialCoursesData(): CoursesDataState {
  return {
    courses: [],
    lessonProgress: {},
    courseActivity: {},
    lastOpenedByCourse: {},
    audioQueue: [],
    playbackRate: 1,
    appliedHistoricalSeeds: {},
  };
}
