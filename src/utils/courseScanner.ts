import type {
  CourseFileEntry,
  CourseFileKind,
  CourseModule,
  CourseStage,
  LocalCourse,
} from '../types/course';

const VIDEO_EXTS = new Set(['mp4', 'mkv', 'webm', 'mov', 'm4v', 'avi', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'wma']);
const PDF_EXTS = new Set(['pdf']);
const DOC_EXTS = new Set([
  'txt',
  'md',
  'doc',
  'docx',
  'epub',
  'srt',
  'vtt',
  'html',
  'htm',
  'xlsx',
  'csv',
  'pptx',
  'apkg',
  'rtf',
]);
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp']);

const IGNORED_NAMES = new Set([
  '.ds_store',
  'thumbs.db',
  'desktop.ini',
  '__macosx',
  '.git',
  'node_modules',
]);

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
}

export function slugifyCourseId(folderName: string): string {
  const cleaned = folderName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `curso-${Date.now()}`;
}

export function detectFileKind(fileName: string): { kind: CourseFileKind; ext: string } {
  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx > 0 ? fileName.slice(dotIdx + 1).toLowerCase() : '';
  if (VIDEO_EXTS.has(ext)) return { kind: 'video', ext };
  if (AUDIO_EXTS.has(ext)) return { kind: 'audio', ext };
  if (PDF_EXTS.has(ext)) return { kind: 'pdf', ext };
  if (DOC_EXTS.has(ext)) return { kind: 'document', ext };
  if (IMAGE_EXTS.has(ext)) return { kind: 'image', ext };
  return { kind: 'other', ext };
}

export function stripExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  return dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
}

function shouldIgnoreSegment(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return !lower || lower.startsWith('.') || IGNORED_NAMES.has(lower);
}

export interface RawScannedFile {
  relativePath: string; // e.g., "01 - Fundação/Módulo 00/1 - Comece por aqui.mp4"
  name: string;
  size: number;
  file?: File;
}

export function buildLocalCourseFromRawFiles(
  folderName: string,
  rawFiles: RawScannedFile[],
  sourceType: 'local-server' | 'fsa' | 'webkitdirectory',
  existingCourseId?: string,
  existingName?: string,
  localPath?: string
): { course: LocalCourse; fileMap: Map<string, File> } {
  const courseId = existingCourseId || slugifyCourseId(folderName);
  const fileMap = new Map<string, File>();

  // Filter ignored files
  const validFiles = rawFiles.filter((rf) => {
    const parts = rf.relativePath.split('/').filter(Boolean);
    if (parts.length === 0) return false;
    return !parts.some(shouldIgnoreSegment);
  });

  // Determine hierarchy depth:
  // If we have paths with >= 3 parts (Stage/Module/file), use 3-level hierarchy.
  // If max depth is 2 (Module/file), group under a single default stage ("Módulos").
  // If max depth is 1 (file directly in root), group under Stage "Geral" -> Module "Aulas".
  const hasThreeLevels = validFiles.some((f) => f.relativePath.split('/').filter(Boolean).length >= 3);
  const hasTwoLevels = validFiles.some((f) => f.relativePath.split('/').filter(Boolean).length === 2);

  // Map: stageName -> moduleName -> CourseFileEntry[]
  const stageMap = new Map<string, Map<string, CourseFileEntry[]>>();

  for (const rf of validFiles) {
    const parts = rf.relativePath.split('/').filter(Boolean);
    let stageName: string;
    let moduleName: string;
    let subFolder: string | undefined;

    if (hasThreeLevels) {
      if (parts.length >= 3) {
        stageName = parts[0];
        moduleName = parts[1];
        if (parts.length > 3) {
          subFolder = parts.slice(2, parts.length - 1).join(' / ');
        }
      } else if (parts.length === 2) {
        stageName = parts[0];
        moduleName = 'Geral';
      } else {
        stageName = 'Materiais Gerais';
        moduleName = 'Raiz do Curso';
      }
    } else if (hasTwoLevels) {
      if (parts.length === 2) {
        stageName = 'Módulos do Curso';
        moduleName = parts[0];
      } else {
        stageName = 'Módulos do Curso';
        moduleName = 'Geral';
      }
    } else {
      stageName = 'Conteúdo Principal';
      moduleName = folderName || 'Aulas';
    }

    const { kind, ext } = detectFileKind(rf.name);
    const entry: CourseFileEntry = {
      id: `${courseId}::${rf.relativePath}`,
      name: rf.name,
      displayName: stripExtension(rf.name),
      relativePath: rf.relativePath,
      kind,
      ext,
      size: rf.size,
      subFolder,
    };

    if (rf.file) {
      fileMap.set(rf.relativePath, rf.file);
    }

    if (!stageMap.has(stageName)) {
      stageMap.set(stageName, new Map());
    }
    const modMap = stageMap.get(stageName)!;
    if (!modMap.has(moduleName)) {
      modMap.set(moduleName, []);
    }
    modMap.get(moduleName)!.push(entry);
  }

  // Sort stages, modules, and files naturally
  const sortedStageNames = Array.from(stageMap.keys()).sort(naturalCompare);
  const stages: CourseStage[] = [];
  let totalLessons = 0;
  let totalAudios = 0;
  let totalMaterials = 0;

  sortedStageNames.forEach((stageName, sIdx) => {
    const stageId = `${courseId}::stage::${stageName}`;
    const modMap = stageMap.get(stageName)!;
    const sortedModNames = Array.from(modMap.keys()).sort(naturalCompare);

    const modules: CourseModule[] = [];
    sortedModNames.forEach((modName, mIdx) => {
      const files = modMap.get(modName) || [];
      files.sort((a, b) => naturalCompare(a.relativePath, b.relativePath));

      const videos = files.filter((f) => f.kind === 'video');
      const audios = files.filter((f) => f.kind === 'audio');
      const materials = files.filter(
        (f) => f.kind === 'pdf' || f.kind === 'document' || f.kind === 'image'
      );

      // Primary lessons are videos; if a module has no videos, fall back to audios (or PDFs)
      // so audio-only/reading-only modules remain trackable and completable.
      const lessons =
        videos.length > 0
          ? videos
          : audios.length > 0
          ? audios
          : materials.filter((m) => m.kind === 'pdf');

      if (lessons.length === 0 && audios.length === 0 && materials.length === 0) {
        return;
      }

      totalLessons += lessons.length;
      totalAudios += audios.length;
      totalMaterials += materials.length;

      modules.push({
        id: `${courseId}::mod::${stageName}/${modName}`,
        order: mIdx + 1,
        name: modName,
        stageId,
        lessons,
        materials,
        audios,
      });
    });

    if (modules.length > 0) {
      stages.push({
        id: stageId,
        order: sIdx + 1,
        name: stageName,
        modules,
      });
    }
  });

  const nowIso = new Date().toISOString();
  const course: LocalCourse = {
    id: courseId,
    name: existingName || folderName,
    folderName,
    localPath,
    addedAt: nowIso,
    lastScannedAt: nowIso,
    totalLessons,
    totalAudios,
    totalMaterials,
    stages,
    sourceType,
  };

  return { course, fileMap };
}

interface IterableDirectoryHandle extends FileSystemDirectoryHandle {
  entries: () => AsyncIterableIterator<[string, FileSystemHandle]>;
}

async function collectFilesFromDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  prefix = '',
  out: RawScannedFile[] = []
): Promise<RawScannedFile[]> {
  const iterable = dirHandle as IterableDirectoryHandle;
  for await (const [name, handle] of iterable.entries()) {
    if (shouldIgnoreSegment(name)) continue;
    const relPath = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === 'directory') {
      await collectFilesFromDirectoryHandle(handle as FileSystemDirectoryHandle, relPath, out);
    } else if (handle.kind === 'file') {
      const fileHandle = handle as FileSystemFileHandle;
      try {
        const file = await fileHandle.getFile();
        out.push({
          relativePath: relPath,
          name,
          size: file.size,
          file,
        });
      } catch {
        // Skip unreadable file
      }
    }
  }
  return out;
}

export async function scanDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  existingCourseId?: string,
  existingName?: string
): Promise<{ course: LocalCourse; fileMap: Map<string, File> }> {
  const rawFiles = await collectFilesFromDirectoryHandle(dirHandle);
  return buildLocalCourseFromRawFiles(
    dirHandle.name,
    rawFiles,
    'fsa',
    existingCourseId,
    existingName
  );
}

export function scanFileList(
  fileList: FileList | File[],
  existingCourseId?: string,
  existingName?: string
): { course: LocalCourse; fileMap: Map<string, File> } {
  const files = Array.from(fileList);
  if (files.length === 0) {
    throw new Error('Nenhum arquivo encontrado na pasta selecionada.');
  }

  // Extract root folder name from webkitRelativePath
  const firstRel =
    ((files[0] as File & { webkitRelativePath?: string }).webkitRelativePath || files[0].name)
      .replace(/\\/g, '/');
  const firstSegments = firstRel.split('/').filter(Boolean);
  const rootFolder = firstSegments.length > 1 ? firstSegments[0] : 'Curso Local';

  const rawFiles: RawScannedFile[] = [];
  for (const file of files) {
    const rawRel =
      ((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name)
        .replace(/\\/g, '/');
    const parts = rawRel.split('/').filter(Boolean);
    const relPath = parts.length > 1 && parts[0] === rootFolder ? parts.slice(1).join('/') : rawRel;
    if (!relPath) continue;
    rawFiles.push({
      relativePath: relPath,
      name: file.name,
      size: file.size,
      file,
    });
  }

  return buildLocalCourseFromRawFiles(
    rootFolder,
    rawFiles,
    'webkitdirectory',
    existingCourseId,
    existingName
  );
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
