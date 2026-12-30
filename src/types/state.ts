import type { Classification, RoadmapTrack } from './roadmap';
import type { CoursesDataState } from './course';

export type TopicStatus = 'pending' | 'studying' | 'completed' | 'review';

export interface PersonalLink {
  id: string;
  title: string;
  url: string;
}

export interface TopicProgress {
  status: TopicStatus;
  completedSubtopics: string[];
  notes: string;
  links: PersonalLink[];
  pinned: boolean;
  customClassification?: Classification;
  updatedAt: string;
}

export interface TrackActivityMetric {
  topics: number;
  minutes: number;
  sessions: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  topicsCompleted: number;
  sessions: number;
  minutes: number;
  byTrack: Record<string, TrackActivityMetric>;
}

export interface StudyTask {
  id: string;
  title: string;
  topicId?: string;
  trackId?: string;
  done: boolean;
  createdAt: string;
}

export type ThemeId =
  | 'roadflow-light'
  | 'vscode-light'
  | 'catppuccin-latte'
  | 'roadflow-dark'
  | 'vscode-dark'
  | 'dracula'
  | 'tokyo-night'
  | 'one-dark'
  | 'nord';

export interface UserProfile {
  name: string;
  subtitle: string;
  avatarBase64?: string;
  dailyGoalMinutes: number;
  dailyGoalTopics: number;
  darkMode: boolean;
  theme?: ThemeId;
}

export interface AppState {
  schemaVersion: number;
  profile: UserProfile;
  progress: Record<string, TopicProgress>;
  activity: Record<string, DailyActivity>;
  tasks: StudyTask[];
  customTracks: RoadmapTrack[];
  coursesData?: CoursesDataState;
  lastManualBackupAt?: string;
  lastModifiedAt: string;
}

export interface BackupSnapshot {
  id: string;
  createdAt: string;
  reason: string;
  state: AppState;
}
