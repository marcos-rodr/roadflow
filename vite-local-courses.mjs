import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.resolve(__dirname, '.roadflow-courses.json');

const IGNORED_NAMES = new Set([
  '.ds_store',
  'thumbs.db',
  'desktop.ini',
  '__macosx',
  '.git',
  'node_modules',
]);

const MIME_MAP = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.pdf': 'application/pdf',
  '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

function slugifyCourseId(folderName) {
  const cleaned = folderName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'curso-local';
}

function shouldIgnoreSegment(name) {
  const lower = name.trim().toLowerCase();
  return !lower || lower.startsWith('.') || IGNORED_NAMES.has(lower);
}

function saveCourseMounts(entries) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(entries, null, 2) + '\n', 'utf-8');
}

function loadCourseMounts() {
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && typeof item.path === 'string');
      }
    } catch {
      // Ignore parse errors
    }
  }

  // First-run auto-discovery for known local course folders
  const home = os.homedir();
  const candidates = [
    path.join(home, 'Desktop', 'Curso Mairo Vergara 5.0'),
    path.join(home, 'Área de Trabalho', 'Curso Mairo Vergara 5.0'),
  ];
  for (const cand of candidates) {
    try {
      if (fs.existsSync(cand) && fs.statSync(cand).isDirectory()) {
        const folderName = path.basename(cand);
        const initial = [
          {
            id: slugifyCourseId(folderName),
            name: folderName,
            folderName,
            path: path.resolve(cand),
          },
        ];
        saveCourseMounts(initial);
        return initial;
      }
    } catch {
      // Ignore
    }
  }
  return [];
}

function scanDirFiles(rootDir, currentDir = rootDir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(currentDir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (shouldIgnoreSegment(ent.name)) continue;
    const full = path.join(currentDir, ent.name);
    if (ent.isDirectory()) {
      scanDirFiles(rootDir, full, out);
    } else if (ent.isFile()) {
      try {
        const stat = fs.statSync(full);
        const rel = path.relative(rootDir, full).replace(/\\/g, '/');
        out.push({ relativePath: rel, name: ent.name, size: stat.size });
      } catch {
        // Ignore unreadable file
      }
    }
  }
  return out;
}

function serializeMount(entry) {
  const available = fs.existsSync(entry.path) && fs.statSync(entry.path).isDirectory();
  const files = available ? scanDirFiles(entry.path) : [];
  const folderName = entry.folderName || path.basename(entry.path);
  return {
    id: entry.id || slugifyCourseId(folderName),
    name: entry.name || folderName,
    folderName,
    path: entry.path,
    available,
    files,
  };
}

function openNativeFolderDialog() {
  return new Promise((resolve) => {
    const startDir = os.homedir();
    const plat = process.platform;

    if (plat === 'linux') {
      execFile(
        'zenity',
        [
          '--file-selection',
          '--directory',
          '--title=Selecionar pasta do curso (RoadFlow)',
          `--filename=${startDir}/`,
        ],
        (err, stdout) => {
          if (!err) {
            const chosen = stdout.trim();
            return resolve(chosen ? { path: chosen } : { cancelled: true });
          }
          if (err.code === 1 || err.code === 5) return resolve({ cancelled: true });

          execFile(
            'kdialog',
            ['--getexistingdirectory', startDir, '--title', 'Selecionar pasta do curso (RoadFlow)'],
            (kErr, kOut) => {
              if (!kErr) {
                const chosen = kOut.trim();
                return resolve(chosen ? { path: chosen } : { cancelled: true });
              }
              execFile(
                'python3',
                [
                  '-c',
                  'import tkinter as tk; from tkinter import filedialog; r=tk.Tk(); r.withdraw(); print(filedialog.askdirectory(title="Selecionar pasta do curso (RoadFlow)") or "")',
                ],
                (pErr, pOut) => {
                  if (pErr) {
                    return resolve({
                      error: 'Nenhum seletor nativo encontrado (zenity/kdialog/tkinter).',
                    });
                  }
                  const chosen = pOut.trim();
                  resolve(chosen ? { path: chosen } : { cancelled: true });
                }
              );
            }
          );
        }
      );
      return;
    }

    if (plat === 'darwin') {
      execFile(
        'osascript',
        ['-e', 'POSIX path of (choose folder with prompt "Selecionar pasta do curso (RoadFlow)")'],
        (err, stdout) => {
          if (err) return resolve({ cancelled: true });
          const chosen = stdout.trim().replace(/\/+$/, '');
          resolve(chosen ? { path: chosen } : { cancelled: true });
        }
      );
      return;
    }

    if (plat === 'win32') {
      const ps =
        "Add-Type -AssemblyName System.Windows.Forms; $f=New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description='Selecionar pasta do curso (RoadFlow)'; if($f.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK){Write-Output $f.SelectedPath}";
      execFile('powershell', ['-NoProfile', '-STA', '-Command', ps], (err, stdout) => {
        if (err) return resolve({ cancelled: true });
        const chosen = stdout.trim();
        resolve(chosen ? { path: chosen } : { cancelled: true });
      });
      return;
    }

    resolve({ error: 'Sistema operacional sem suporte ao seletor nativo.' });
  });
}

export function localCoursesDevPlugin() {
  const attachMiddleware = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const pathname = urlObj.pathname;

      if (!pathname.startsWith('/api/local-courses')) {
        return next();
      }

      const sendJson = (status, payload) => {
        const body = JSON.stringify(payload);
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      };

      if (pathname === '/api/local-courses/ping' && (req.method === 'GET' || req.method === 'HEAD')) {
        return sendJson(200, { ok: true, mode: 'vite' });
      }

      if (pathname === '/api/local-courses' && req.method === 'GET') {
        const mounts = loadCourseMounts();
        return sendJson(200, { courses: mounts.map(serializeMount) });
      }

      if (pathname === '/api/local-courses/pick' && req.method === 'POST') {
        let rawBody = '';
        for await (const chunk of req) rawBody += chunk;
        let body = {};
        try {
          body = rawBody ? JSON.parse(rawBody) : {};
        } catch {
          body = {};
        }

        let selectedPath;
        if (typeof body.path === 'string' && body.path.trim()) {
          const expanded = body.path.trim().replace(/^~(?=\/|$)/, os.homedir());
          if (!fs.existsSync(expanded) || !fs.statSync(expanded).isDirectory()) {
            return sendJson(400, { error: `Pasta não encontrada: ${expanded}` });
          }
          selectedPath = path.resolve(expanded);
        } else {
          const picked = await openNativeFolderDialog();
          if (picked.error) return sendJson(500, { error: picked.error });
          if (picked.cancelled || !picked.path) return sendJson(200, { cancelled: true });
          selectedPath = path.resolve(picked.path);
        }

        const folderName = path.basename(selectedPath);
        let courseId =
          typeof body.courseId === 'string' && body.courseId.trim()
            ? body.courseId.trim()
            : slugifyCourseId(folderName);
        const courseName =
          typeof body.name === 'string' && body.name.trim() ? body.name.trim() : folderName;

        const mounts = loadCourseMounts();
        const existingIdx = mounts.findIndex(
          (m) => m.id === courseId || path.resolve(m.path) === selectedPath
        );
        if (existingIdx >= 0) {
          courseId = mounts[existingIdx].id || courseId;
          mounts[existingIdx] = {
            id: courseId,
            name: mounts[existingIdx].name || courseName,
            folderName,
            path: selectedPath,
          };
        } else {
          mounts.push({ id: courseId, name: courseName, folderName, path: selectedPath });
        }
        saveCourseMounts(mounts);
        const saved = mounts.find((m) => m.id === courseId);
        return sendJson(200, { course: serializeMount(saved) });
      }

      const deleteMatch = pathname.match(/^\/api\/local-courses\/([^/]+)$/);
      if (deleteMatch && req.method === 'DELETE') {
        const courseId = decodeURIComponent(deleteMatch[1]);
        const mounts = loadCourseMounts();
        const nextMounts = mounts.filter((m) => m.id !== courseId);
        saveCourseMounts(nextMounts);
        return sendJson(200, { ok: true, removed: mounts.length - nextMounts.length });
      }

      const fileMatch = pathname.match(/^\/api\/local-courses\/([^/]+)\/file\/(.+)$/);
      if (fileMatch && (req.method === 'GET' || req.method === 'HEAD')) {
        const courseId = decodeURIComponent(fileMatch[1]);
        const relPath = decodeURIComponent(fileMatch[2]).replace(/^\/+/, '');
        const mounts = loadCourseMounts();
        const mount = mounts.find((m) => m.id === courseId);
        if (!mount) {
          res.statusCode = 404;
          return res.end('Course not found');
        }
        const rootDir = path.resolve(mount.path);
        const target = path.resolve(rootDir, relPath);
        if (!target.startsWith(rootDir + path.sep) && target !== rootDir) {
          res.statusCode = 403;
          return res.end('Forbidden');
        }
        if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
          res.statusCode = 404;
          return res.end('File not found');
        }

        const stat = fs.statSync(target);
        const fileSize = stat.size;
        const ext = path.extname(target).toLowerCase();
        const mime = MIME_MAP[ext] || 'application/octet-stream';
        const rangeHeader = req.headers.range;

        res.setHeader('Content-Type', mime);
        res.setHeader('Accept-Ranges', 'bytes');

        if (rangeHeader && rangeHeader.startsWith('bytes=')) {
          const [startStr, endStr] = rangeHeader.replace('bytes=', '').split(',')[0].split('-');
          const start = startStr
            ? parseInt(startStr, 10)
            : Math.max(0, fileSize - parseInt(endStr, 10));
          const end =
            endStr && startStr ? Math.min(parseInt(endStr, 10), fileSize - 1) : fileSize - 1;
          if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${fileSize}`);
            return res.end();
          }
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
          res.setHeader('Content-Length', String(end - start + 1));
          if (req.method === 'HEAD') return res.end();
          fs.createReadStream(target, { start, end }).pipe(res);
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', String(fileSize));
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(target).pipe(res);
        return;
      }

      res.statusCode = 404;
      res.end('Not found');
    });
  };

  return {
    name: 'roadflow-local-courses-bridge',
    configureServer: attachMiddleware,
    configurePreviewServer: attachMiddleware,
  };
}
