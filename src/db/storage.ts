import { openDB, type IDBPDatabase } from 'idb';
import type { AppState, BackupSnapshot } from '../types/state';
import { createInitialCoursesData } from '../types/course';

const DB_NAME = 'roadflow-db';
const DB_VERSION = 1;
const STATE_STORE = 'appState';
const SNAPSHOT_STORE = 'snapshots';
const LOCAL_STORAGE_KEY = 'roadflow_state_v1';
const MAX_SNAPSHOTS = 5;

export function createInitialState(): AppState {
  return {
    schemaVersion: 1,
    profile: {
      name: 'Marcos',
      subtitle: 'Continue sua jornada e alcance suas metas',
      dailyGoalMinutes: 30,
      dailyGoalTopics: 1,
      darkMode: false,
      theme: 'roadflow-light',
    },
    progress: {},
    activity: {},
    tasks: [],
    customTracks: [],
    coursesData: createInitialCoursesData(),
    lastModifiedAt: new Date().toISOString(),
  };
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STATE_STORE)) {
          db.createObjectStore(STATE_STORE);
        }
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadAppState(): Promise<AppState> {
  try {
    const db = await getDb();
    const saved = await db.get(STATE_STORE, 'current');
    if (saved && typeof saved === 'object') {
      return { ...createInitialState(), ...saved };
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...createInitialState(), ...parsed };
    }
  } catch {
    // Ignore parse errors
  }

  return createInitialState();
}

export async function saveAppState(state: AppState): Promise<void> {
  const payload: AppState = {
    ...state,
    lastModifiedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota or private mode
  }

  try {
    const db = await getDb();
    await db.put(STATE_STORE, payload, 'current');
  } catch {
    // Fallback already saved in localStorage
  }
}

export async function createSnapshot(reason: string, state: AppState): Promise<BackupSnapshot | null> {
  const snapshot: BackupSnapshot = {
    id: `snap-${Date.now()}`,
    createdAt: new Date().toISOString(),
    reason,
    state: JSON.parse(JSON.stringify(state)),
  };

  try {
    const db = await getDb();
    await db.put(SNAPSHOT_STORE, snapshot);
    const all: BackupSnapshot[] = await db.getAll(SNAPSHOT_STORE);
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (all.length > MAX_SNAPSHOTS) {
      const toDelete = all.slice(MAX_SNAPSHOTS);
      for (const item of toDelete) {
        await db.delete(SNAPSHOT_STORE, item.id);
      }
    }
    return snapshot;
  } catch {
    return null;
  }
}

export async function listSnapshots(): Promise<BackupSnapshot[]> {
  try {
    const db = await getDb();
    const all: BackupSnapshot[] = await db.getAll(SNAPSHOT_STORE);
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}
