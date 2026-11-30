// Builds a throwaway agent home with synthetic sessions, for cases the committed fixtures do not cover.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export function createTempHome() {
  const home = mkdtempSync(join(tmpdir(), 'agent-home-'));
  const projectsDir = join(home, 'projects');
  mkdirSync(projectsDir);

  const addProject = (dir) => {
    const path = join(projectsDir, dir);
    mkdirSync(path, { recursive: true });
    return path;
  };

  // `rel` is relative to the project directory, so nested transcripts can be written too.
  // `content` wins over `records`; records are written one JSON object per line.
  const addFile = (dir, rel, { content, records = [], mtime } = {}) => {
    const path = join(addProject(dir), rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content ?? records.map((r) => `${JSON.stringify(r)}\n`).join(''));
    if (mtime) utimesSync(path, mtime, mtime);
    return path;
  };

  const addSession = (dir, id, options) => addFile(dir, `${id}.jsonl`, options);

  // A junction needs no extra rights on Windows; other platforms ignore the type.
  const linkDir = (target, name) => {
    const path = join(projectsDir, name);
    symlinkSync(target, path, 'junction');
    return path;
  };

  // rmSync removes a link itself and never follows it into the target.
  const cleanup = () => rmSync(home, { recursive: true, force: true });

  return { home, projectsDir, addProject, addFile, addSession, linkDir, cleanup };
}
