// Times the first opening of the dashboard (D6): an empty memo, so every journal is read.
// Prints only the number of sessions and the time, so the output is safe to share.
// Run it yourself on your own home: node scripts/measure-first-open.mjs

async function measure() {
  const { app } = await import('../server.js');
  const { projectsDir } = await import('../lib/claude/index.js');
  const { scanSessions } = await import('../lib/claude/scan.js');

  const server = await new Promise((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', (error) => (error ? reject(error) : resolve(s)));
  });
  try {
    const started = performance.now();
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
    await response.text();
    const elapsed = Math.round(performance.now() - started);
    if (!response.ok) throw new Error('the dashboard did not answer');

    // Counted after the timed request, so it does not warm anything up first.
    const { state, sessions } = scanSessions(projectsDir());
    if (state === 'unreadable') {
      process.stderr.write('measurement failed: the projects directory could not be read\n');
      process.exitCode = 1;
      return;
    }
    process.stdout.write(`sessions: ${sessions.length}\nfirst open: ${elapsed} ms\n`);
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

// Error messages can carry paths or content, so none of them is printed.
try {
  await measure();
} catch {
  process.stderr.write('measurement failed\n');
  process.exitCode = 1;
}
