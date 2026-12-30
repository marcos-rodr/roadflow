import type { RawScannedFile } from './courseScanner';

export interface ServerMountedCourse {
  id: string;
  name: string;
  folderName: string;
  path: string;
  available: boolean;
  files: RawScannedFile[];
}

function canUseHttpApi(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  );
}

/**
 * Queries the RoadFlow local server (server.py / Vite dev plugin) for permanently
 * linked course folders. Returns null when running without the local server bridge
 * (e.g. file:// standalone mode or static hosting).
 */
export async function fetchLocalServerCourses(): Promise<ServerMountedCourse[] | null> {
  if (!canUseHttpApi()) return null;
  try {
    const resp = await fetch('/api/local-courses', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = await resp.json();
    if (!data || !Array.isArray(data.courses)) return null;
    return data.courses as ServerMountedCourse[];
  } catch {
    return null;
  }
}

export interface PickLocalCourseResult {
  course?: ServerMountedCourse;
  cancelled?: boolean;
  error?: string;
}

/**
 * Opens the native OS folder picker (or binds a provided path) through the local
 * server and saves the link permanently in .roadflow-courses.json.
 */
export async function pickLocalServerCourse(opts?: {
  courseId?: string;
  name?: string;
  path?: string;
}): Promise<PickLocalCourseResult> {
  if (!canUseHttpApi()) {
    return { error: 'Servidor local não está ativo neste modo.' };
  }
  try {
    const resp = await fetch('/api/local-courses/pick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts || {}),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { error: data.error || 'Não foi possível vincular a pasta do curso.' };
    }
    if (data.cancelled) return { cancelled: true };
    if (data.course) return { course: data.course as ServerMountedCourse };
    return { error: 'Resposta inesperada do servidor local.' };
  } catch {
    return { error: 'Não foi possível comunicar com o servidor local.' };
  }
}

export async function removeLocalServerCourse(courseId: string): Promise<void> {
  if (!canUseHttpApi()) return;
  try {
    await fetch(`/api/local-courses/${encodeURIComponent(courseId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore network errors
  }
}

export function buildLocalServerFileUrl(courseId: string, relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const encodedPath = normalized
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `/api/local-courses/${encodeURIComponent(courseId)}/file/${encodedPath}`;
}

export function safeRevokeObjectUrl(url: string | null | undefined): void {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}
