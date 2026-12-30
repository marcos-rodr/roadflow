#!/usr/bin/env python3
"""
RoadFlow Local Server + Persistent Local Courses Bridge.
Serves the built PWA (dist/) and persists linked local course folders in
.roadflow-courses.json so courses stay permanently connected across reloads
and browser restarts (including Firefox and mobile devices on the same Wi-Fi).
"""

import http.server
import json
import mimetypes
import os
import platform
import re
import socketserver
import subprocess
import sys
import unicodedata
import urllib.parse
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DIST_DIR = BASE_DIR / "dist"
CONFIG_PATH = BASE_DIR / ".roadflow-courses.json"

IGNORED_NAMES = {
    ".ds_store",
    "thumbs.db",
    "desktop.ini",
    "__macosx",
    ".git",
    "node_modules",
}

DEFAULT_COURSE_CANDIDATES = [
    Path.home() / "Desktop" / "Curso Mairo Vergara 5.0",
    Path.home() / "Área de Trabalho" / "Curso Mairo Vergara 5.0",
]

# Ensure common media MIME types are always registered
EXTRA_MIMES = {
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".avi": "video/x-msvideo",
    ".ogv": "video/ogg",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".opus": "audio/opus",
    ".wav": "audio/wav",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
    ".pdf": "application/pdf",
    ".srt": "text/plain; charset=utf-8",
    ".vtt": "text/vtt; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".webmanifest": "application/manifest+json",
}
for ext, mime in EXTRA_MIMES.items():
    mimetypes.add_type(mime, ext)


def slugify_course_id(folder_name: str) -> str:
    nfd = unicodedata.normalize("NFD", folder_name)
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    cleaned = re.sub(r"[^a-z0-9]+", "-", stripped.lower()).strip("-")
    return cleaned or "curso-local"


def should_ignore_segment(name: str) -> bool:
    lower = name.strip().lower()
    return (not lower) or lower.startswith(".") or (lower in IGNORED_NAMES)


def load_saved_courses() -> list[dict]:
    if CONFIG_PATH.exists():
        try:
            data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return [item for item in data if isinstance(item, dict) and item.get("path")]
        except Exception:
            pass

    # First-run auto-discovery for known local course folders (e.g. CIMV 5.0)
    discovered: list[dict] = []
    for candidate in DEFAULT_COURSE_CANDIDATES:
        try:
            if candidate.is_dir():
                folder_name = candidate.name
                discovered.append(
                    {
                        "id": slugify_course_id(folder_name),
                        "name": folder_name,
                        "folderName": folder_name,
                        "path": str(candidate.resolve()),
                    }
                )
                break
        except Exception:
            pass

    if discovered:
        save_courses(discovered)
    return discovered


def save_courses(entries: list[dict]) -> None:
    CONFIG_PATH.write_text(
        json.dumps(entries, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def scan_course_directory(root_path: Path) -> list[dict]:
    files: list[dict] = []
    root_str = str(root_path)
    for dirpath, dirnames, filenames in os.walk(root_str):
        dirnames[:] = [d for d in dirnames if not should_ignore_segment(d)]
        for filename in filenames:
            if should_ignore_segment(filename):
                continue
            full_path = os.path.join(dirpath, filename)
            rel_path = os.path.relpath(full_path, root_str).replace("\\", "/")
            try:
                size = os.path.getsize(full_path)
            except OSError:
                continue
            files.append(
                {
                    "relativePath": rel_path,
                    "name": filename,
                    "size": size,
                }
            )
    return files


def serialize_course_entry(entry: dict) -> dict:
    folder_path = Path(entry["path"])
    available = folder_path.is_dir()
    files = scan_course_directory(folder_path) if available else []
    folder_name = entry.get("folderName") or folder_path.name
    course_id = entry.get("id") or slugify_course_id(folder_name)
    return {
        "id": course_id,
        "name": entry.get("name") or folder_name,
        "folderName": folder_name,
        "path": str(folder_path),
        "available": available,
        "files": files,
    }


def open_native_folder_dialog(initial_dir: str | None = None) -> tuple[str | None, str | None]:
    """
    Opens a native OS folder picker dialog.
    Returns (selected_path, error_message). If user cancelled, returns (None, None).
    """
    system = platform.system().lower()
    start_dir = initial_dir if initial_dir and os.path.isdir(initial_dir) else str(Path.home())

    if system == "linux":
        # Prefer zenity, then kdialog, then tkinter
        if shutil_which("zenity"):
            proc = subprocess.run(
                [
                    "zenity",
                    "--file-selection",
                    "--directory",
                    "--title=Selecionar pasta do curso (RoadFlow)",
                    f"--filename={start_dir.rstrip('/')}/",
                ],
                capture_output=True,
                text=True,
            )
            if proc.returncode == 0:
                chosen = proc.stdout.strip()
                return (chosen or None, None)
            if proc.returncode in (1, 5):
                return (None, None)
        if shutil_which("kdialog"):
            proc = subprocess.run(
                [
                    "kdialog",
                    "--getexistingdirectory",
                    start_dir,
                    "--title",
                    "Selecionar pasta do curso (RoadFlow)",
                ],
                capture_output=True,
                text=True,
            )
            if proc.returncode == 0:
                chosen = proc.stdout.strip()
                return (chosen or None, None)
            return (None, None)
    elif system == "darwin":
        script = 'POSIX path of (choose folder with prompt "Selecionar pasta do curso (RoadFlow)")'
        proc = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
        if proc.returncode == 0:
            chosen = proc.stdout.strip().rstrip("/")
            return (chosen or None, None)
        return (None, None)
    elif system == "windows":
        ps_cmd = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$f = New-Object System.Windows.Forms.FolderBrowserDialog; "
            "$f.Description = 'Selecionar pasta do curso (RoadFlow)'; "
            "if ($f.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $f.SelectedPath }"
        )
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-STA", "-Command", ps_cmd],
            capture_output=True,
            text=True,
        )
        if proc.returncode == 0:
            chosen = proc.stdout.strip()
            return (chosen or None, None)
        return (None, None)

    # Cross-platform fallback via tkinter
    try:
        import tkinter as tk
        from tkinter import filedialog

        root = tk.Tk()
        root.withdraw()
        try:
            root.attributes("-topmost", True)
        except Exception:
            pass
        chosen = filedialog.askdirectory(
            initialdir=start_dir,
            title="Selecionar pasta do curso (RoadFlow)",
        )
        root.destroy()
        return (chosen or None, None)
    except Exception as exc:
        return (None, f"Não foi possível abrir o seletor de pastas nativo ({exc}).")


def shutil_which(cmd: str) -> str | None:
    for p in os.environ.get("PATH", "").split(os.pathsep):
        full = os.path.join(p, cmd)
        if os.path.isfile(full) and os.access(full, os.X_OK):
            return full
    return None


class ThreadedTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


class RoadFlowHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:
        # Keep console output concise (only log API errors or server issues)
        pass

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _read_json_body(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def _serve_file_with_ranges(self, file_path: Path, head_only: bool = False) -> None:
        if not file_path.is_file():
            self.send_error(404, "File not found")
            return

        file_size = file_path.stat().st_size
        ext = file_path.suffix.lower()
        mime = EXTRA_MIMES.get(ext) or mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"

        range_header = self.headers.get("Range")
        start = 0
        end = file_size - 1
        status = 200

        if range_header and range_header.startswith("bytes="):
            range_spec = range_header[len("bytes=") :].split(",")[0].strip()
            parts = range_spec.split("-", 1)
            try:
                if parts[0] == "":
                    # Suffix range: bytes=-500
                    suffix = int(parts[1])
                    start = max(0, file_size - suffix)
                else:
                    start = int(parts[0])
                    if parts[1]:
                        end = min(int(parts[1]), file_size - 1)
                if start > end or start >= file_size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{file_size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                status = 206
            except ValueError:
                start = 0
                end = file_size - 1
                status = 200

        content_length = max(0, end - start + 1) if file_size > 0 else 0

        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(content_length))
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.end_headers()

        if head_only or content_length == 0:
            return

        chunk_size = 256 * 1024
        try:
            with open(file_path, "rb") as f:
                f.seek(start)
                remaining = content_length
                while remaining > 0:
                    chunk = f.read(min(chunk_size, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _handle_course_file(self, course_id: str, encoded_rel_path: str, head_only: bool) -> None:
        courses = load_saved_courses()
        entry = next((c for c in courses if c.get("id") == course_id), None)
        if not entry:
            self.send_error(404, "Course not found")
            return

        root = Path(entry["path"]).resolve()
        rel_path = urllib.parse.unquote(encoded_rel_path).lstrip("/")
        target = (root / rel_path).resolve()

        # Strict path traversal protection
        try:
            target.relative_to(root)
        except ValueError:
            self.send_error(403, "Forbidden")
            return

        self._serve_file_with_ranges(target, head_only=head_only)

    def _handle_static(self, raw_path: str, head_only: bool = False) -> None:
        if not DIST_DIR.is_dir():
            self.send_error(503, "Pasta dist/ não encontrada. Execute npm run build.")
            return

        clean = urllib.parse.unquote(raw_path).lstrip("/")
        dist_root = DIST_DIR.resolve()
        candidate = (dist_root / clean).resolve() if clean else (dist_root / "index.html").resolve()

        try:
            candidate.relative_to(dist_root)
        except ValueError:
            self.send_error(403, "Forbidden")
            return

        if candidate.is_dir():
            candidate = candidate / "index.html"

        if not candidate.is_file():
            # SPA fallback (only for routes without a file extension)
            if "." not in Path(clean).name:
                candidate = dist_root / "index.html"
            else:
                self.send_error(404, "Not found")
                return

        self._serve_file_with_ranges(candidate, head_only=head_only)

    def do_HEAD(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path

        if path == "/api/local-courses/ping":
            self._send_json(200, {"ok": True, "mode": "python"})
            return

        m = re.match(r"^/api/local-courses/([^/]+)/file/(.+)$", path)
        if m:
            course_id = urllib.parse.unquote(m.group(1))
            self._handle_course_file(course_id, m.group(2), head_only=True)
            return

        self._handle_static(path, head_only=True)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path

        if path == "/api/local-courses/ping":
            self._send_json(200, {"ok": True, "mode": "python"})
            return

        if path == "/api/local-courses":
            entries = load_saved_courses()
            serialized = [serialize_course_entry(e) for e in entries]
            self._send_json(200, {"courses": serialized})
            return

        m = re.match(r"^/api/local-courses/([^/]+)/file/(.+)$", path)
        if m:
            course_id = urllib.parse.unquote(m.group(1))
            self._handle_course_file(course_id, m.group(2), head_only=False)
            return

        self._handle_static(path, head_only=False)

    def do_POST(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path

        if path == "/api/local-courses/pick":
            body = self._read_json_body()
            manual_path = body.get("path")
            preferred_id = body.get("courseId")
            preferred_name = body.get("name")

            if manual_path and isinstance(manual_path, str):
                selected = os.path.expanduser(manual_path.strip())
                if not os.path.isdir(selected):
                    self._send_json(400, {"error": f"Pasta não encontrada: {selected}"})
                    return
            else:
                selected, err = open_native_folder_dialog()
                if err:
                    self._send_json(500, {"error": err})
                    return
                if not selected:
                    self._send_json(200, {"cancelled": True})
                    return

            resolved = Path(selected).resolve()
            folder_name = resolved.name
            course_id = (
                preferred_id.strip()
                if isinstance(preferred_id, str) and preferred_id.strip()
                else slugify_course_id(folder_name)
            )
            course_name = (
                preferred_name.strip()
                if isinstance(preferred_name, str) and preferred_name.strip()
                else folder_name
            )

            entries = load_saved_courses()
            updated = False
            for idx, item in enumerate(entries):
                if item.get("id") == course_id or str(Path(item["path"]).resolve()) == str(resolved):
                    entries[idx] = {
                        "id": item.get("id") or course_id,
                        "name": item.get("name") or course_name,
                        "folderName": folder_name,
                        "path": str(resolved),
                    }
                    course_id = entries[idx]["id"]
                    updated = True
                    break

            if not updated:
                entries.append(
                    {
                        "id": course_id,
                        "name": course_name,
                        "folderName": folder_name,
                        "path": str(resolved),
                    }
                )

            save_courses(entries)
            saved_entry = next(e for e in entries if e["id"] == course_id)
            self._send_json(200, {"course": serialize_course_entry(saved_entry)})
            return

        self.send_error(404, "Endpoint not found")

    def do_DELETE(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        m = re.match(r"^/api/local-courses/([^/]+)$", parsed.path)
        if m:
            course_id = urllib.parse.unquote(m.group(1))
            entries = load_saved_courses()
            next_entries = [e for e in entries if e.get("id") != course_id]
            save_courses(next_entries)
            self._send_json(200, {"ok": True, "removed": len(entries) - len(next_entries)})
            return

        self.send_error(404, "Endpoint not found")


def main() -> None:
    port = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else "8080"))
    host = os.environ.get("HOST", "0.0.0.0")

    # Trigger initial discovery on startup so mounted courses are ready immediately
    mounted = load_saved_courses()
    if mounted:
        names = ", ".join(m.get("name") or m.get("folderName", "") for m in mounted)
        print(f"  📚 Cursos vinculados permanentemente: {names}")

    with ThreadedTCPServer((host, port), RoadFlowHandler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nEncerrando RoadFlow...")


if __name__ == "__main__":
    main()
