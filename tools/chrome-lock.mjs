// One Chrome at a time on this machine: every tool that opens it waits here for its turn.
import { mkdirSync, rmdirSync, statSync, utimesSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/** Waits for the slot (9 minutes by default) and returns the function that gives it back. */
export async function takeChrome(minutes = 9) {
  // Work copies live in <project>/.work/<name>, so they share one lock.
  const here = resolve('.').replaceAll('\\', '/'), base = here.includes('/.work/') ? here.slice(0, here.indexOf('/.work/')) : here;
  const lock = `${base}/.work/chrome.lock`;
  mkdirSync(dirname(lock), { recursive: true });
  const t0 = Date.now();
  for (;;) {
    try { mkdirSync(lock); break; } catch {
      // A holder renews the lock every 5 s; one that died is taken over.
      let age = 0; try { age = Date.now() - statSync(lock).mtimeMs; } catch { continue; }
      if (age > 30000) { try { rmdirSync(lock); } catch { /* someone else did */ } continue; }
      if (Date.now() - t0 > minutes * 60000) { console.error(`waited ${minutes} minutes for Chrome`); process.exit(2); }
      await new Promise(r => setTimeout(r, 500));
    }
  }
  const beat = setInterval(() => { try { utimesSync(lock, new Date(), new Date()); } catch { /* released */ } }, 5000);
  return () => { clearInterval(beat); try { rmdirSync(lock); } catch { /* gone */ } };
}
