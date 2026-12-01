// Lists projects and session files from metadata alone; no file content is read here.
//
// A session is only <projects>/<project>/<id>.jsonl under the real projects directory. Links are
// never followed: a target inside that tree is already found at its real location (so it gives one
// row, in the project that holds the file), and a target outside it must not be touched at all.
import { lstatSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';

const EXT = '.jsonl';

function result(state, projects = [], sessions = [], unreadableProjects = 0) {
  return { state, projects, sessions, unreadableProjects };
}

export function scanSessions(projectsDir) {
  let root;
  let names;
  try {
    if (!statSync(projectsDir, { throwIfNoEntry: false })) return result('missing');
    root = realpathSync(projectsDir);
    names = readdirSync(root);
  } catch {
    return result('unreadable');
  }

  const projects = [];
  const sessions = [];
  let unreadable = 0;

  for (const dir of names) {
    const projectPath = join(root, dir);
    let files;
    try {
      if (!lstatSync(projectPath).isDirectory()) continue;
      files = readdirSync(projectPath);
    } catch {
      unreadable += 1;
      continue;
    }
    projects.push({ dir });

    for (const name of files) {
      if (!name.endsWith(EXT)) continue;
      const path = join(projectPath, name);
      const session = { id: name.slice(0, -EXT.length), projectDir: dir, path };
      let st;
      try {
        st = lstatSync(path, { throwIfNoEntry: false });
      } catch {
        // It is there but cannot be examined: keep it listed. With no size it is never read,
        // because it could be a link leading outside.
        sessions.push({ ...session, size: null, mtimeMs: null });
        continue;
      }
      // No stats means the file vanished after the listing.
      if (!st?.isFile()) continue;
      sessions.push({ ...session, size: st.size, mtimeMs: st.mtimeMs });
    }
  }

  // With an unreadable project we cannot claim there are no sessions; "ok" keeps its note visible.
  const state = sessions.length === 0 && unreadable === 0 ? 'empty' : 'ok';
  return result(state, projects, sessions, unreadable);
}
