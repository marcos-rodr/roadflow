import { openDB, type IDBPDatabase } from 'idb';

const HANDLES_DB_NAME = 'roadflow-course-handles';
const HANDLES_DB_VERSION = 1;
const HANDLES_STORE = 'dirHandles';

let handlesDbPromise: Promise<IDBPDatabase> | null = null;

function getHandlesDb(): Promise<IDBPDatabase> {
  if (!handlesDbPromise) {
    handlesDbPromise = openDB(HANDLES_DB_NAME, HANDLES_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(HANDLES_STORE)) {
          db.createObjectStore(HANDLES_STORE);
        }
      },
    });
  }
  return handlesDbPromise;
}

// In-memory runtime file maps (used for webkitdirectory uploads and fast cache)
const memoryFilesByCourse = new Map<string, Map<string, File>>();
// In-memory directory handles cache
const memoryHandlesByCourse = new Map<string, FileSystemDirectoryHandle>();

export function setCourseMemoryFiles(courseId: string, files: Map<string, File>): void {
  memoryFilesByCourse.set(courseId, files);
}

export function clearCourseMemoryData(courseId: string): void {
  memoryFilesByCourse.delete(courseId);
  memoryHandlesByCourse.delete(courseId);
}

export function hasCourseMemoryFiles(courseId: string): boolean {
  const map = memoryFilesByCourse.get(courseId);
  return Boolean(map && map.size > 0);
}

export async function saveCourseDirectoryHandle(
  courseId: string,
  handle: FileSystemDirectoryHandle
): Promise<void> {
  memoryHandlesByCourse.set(courseId, handle);
  try {
    const db = await getHandlesDb();
    await db.put(HANDLES_STORE, handle, courseId);
  } catch {
    // Ignore IDB storage errors in private/restricted browsers
  }
}

export async function getCourseDirectoryHandle(
  courseId: string
): Promise<FileSystemDirectoryHandle | null> {
  const cached = memoryHandlesByCourse.get(courseId);
  if (cached) return cached;

  try {
    const db = await getHandlesDb();
    const handle = (await db.get(HANDLES_STORE, courseId)) as
      | FileSystemDirectoryHandle
      | undefined;
    if (handle) {
      memoryHandlesByCourse.set(courseId, handle);
      return handle;
    }
  } catch {
    // Ignore IDB errors
  }
  return null;
}

export async function deleteCourseDirectoryHandle(courseId: string): Promise<void> {
  clearCourseMemoryData(courseId);
  try {
    const db = await getHandlesDb();
    await db.delete(HANDLES_STORE, courseId);
  } catch {
    // Ignore
  }
}

type PermissionStateLike = 'granted' | 'denied' | 'prompt';

interface DirectoryHandleWithPermission extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionStateLike>;
  requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionStateLike>;
}

export async function checkDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  const permHandle = handle as DirectoryHandleWithPermission;
  if (typeof permHandle.queryPermission === 'function') {
    try {
      const status = await permHandle.queryPermission({ mode: 'read' });
      return status === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

export async function requestDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  const permHandle = handle as DirectoryHandleWithPermission;
  if (typeof permHandle.requestPermission === 'function') {
    try {
      const status = await permHandle.requestPermission({ mode: 'read' });
      return status === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

export async function resolveCourseFile(
  courseId: string,
  relativePath: string
): Promise<File | null> {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const memMap = memoryFilesByCourse.get(courseId);
  if (memMap) {
    const found = memMap.get(normalized);
    if (found) return found;
  }

  const rootHandle = await getCourseDirectoryHandle(courseId);
  if (!rootHandle) return null;

  const granted = await checkDirectoryPermission(rootHandle);
  if (!granted) return null;

  try {
    const parts = normalized.split('/').filter(Boolean);
    if (parts.length === 0) return null;
    let currentDir: FileSystemDirectoryHandle = rootHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      currentDir = await currentDir.getDirectoryHandle(parts[i]);
    }
    const fileHandle = await currentDir.getFileHandle(parts[parts.length - 1]);
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}
