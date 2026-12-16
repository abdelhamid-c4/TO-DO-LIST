/**
 * File-backed data store for Atelier.
 *
 * - Data lives in <userData>/atelier-data.json (survives cache clears, no 5 MB localStorage cap).
 * - Writes are atomic (tmp file + rename) and serialized, so a crash mid-write never corrupts data.
 * - Rapid saves are coalesced: only the latest payload is written.
 * - A rolling daily backup is kept in <userData>/backups (last BACKUP_KEEP days).
 * - A corrupt data file is quarantined and the newest valid backup is restored.
 */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const SCHEMA_VERSION = 1;
const BACKUP_KEEP = 7;
const MAX_BYTES = 50 * 1024 * 1024;

class DataStore {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'atelier-data.json');
    this.backupDir = path.join(dir, 'backups');
    this.pending = null; // latest payload waiting to be written
    this.writing = null; // promise of the in-flight write loop
  }

  /** Returns { data, recoveredFrom } — data is null when nothing has been saved yet. */
  async load() {
    await fsp.mkdir(this.dir, { recursive: true });
    try {
      const raw = await fsp.readFile(this.file, 'utf8');
      const data = parseSnapshot(raw);
      await this.backupDaily(raw);
      return { data, recoveredFrom: null };
    } catch (err) {
      if (err.code === 'ENOENT') return { data: null, recoveredFrom: null };

      // Unreadable/corrupt: keep the broken file for inspection, fall back to the newest backup.
      const quarantine = `${this.file}.corrupt-${Date.now()}`;
      await fsp.rename(this.file, quarantine).catch(() => {});
      console.error('[store] data file unreadable, quarantined at', quarantine, err.message);

      for (const name of await this.listBackups()) {
        try {
          const raw = await fsp.readFile(path.join(this.backupDir, name), 'utf8');
          const data = parseSnapshot(raw);
          await atomicWrite(this.file, raw);
          return { data, recoveredFrom: name };
        } catch {
          // try the next-oldest backup
        }
      }
      return { data: null, recoveredFrom: null };
    }
  }

  /** Read-only look at the saved data (no backups, no recovery). Returns null if unavailable. */
  async peek() {
    try {
      return parseSnapshot(await fsp.readFile(this.file, 'utf8'));
    } catch {
      return null;
    }
  }

  /** Queue a snapshot to be written. Resolves once it (or a newer one) is on disk. */
  save(snapshot) {
    const raw = serializeSnapshot(snapshot);
    this.pending = raw;
    if (!this.writing) {
      this.writing = this.drain().finally(() => {
        this.writing = null;
      });
    }
    return this.writing;
  }

  /** Synchronous write used during shutdown, when async work may not finish. */
  saveSync(snapshot) {
    const raw = serializeSnapshot(snapshot);
    this.pending = null;
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, raw, 'utf8');
    fs.renameSync(tmp, this.file);
  }

  async flush() {
    if (this.writing) await this.writing;
  }

  async drain() {
    while (this.pending !== null) {
      const raw = this.pending;
      this.pending = null;
      await fsp.mkdir(this.dir, { recursive: true });
      await atomicWrite(this.file, raw);
    }
  }

  async backupDaily(raw) {
    try {
      await fsp.mkdir(this.backupDir, { recursive: true });
      const today = new Date().toISOString().slice(0, 10);
      const target = path.join(this.backupDir, `atelier-${today}.json`);
      if (!fs.existsSync(target)) await fsp.writeFile(target, raw, 'utf8');

      const backups = await this.listBackups();
      await Promise.all(
        backups.slice(BACKUP_KEEP).map((name) => fsp.unlink(path.join(this.backupDir, name)).catch(() => {}))
      );
    } catch (err) {
      console.warn('[store] daily backup failed:', err.message);
    }
  }

  /** Backup file names, newest first. */
  async listBackups() {
    try {
      const names = await fsp.readdir(this.backupDir);
      return names
        .filter((n) => /^atelier-\d{4}-\d{2}-\d{2}\.json$/.test(n))
        .sort()
        .reverse();
    } catch {
      return [];
    }
  }
}

function serializeSnapshot(snapshot) {
  const clean = validateSnapshot(snapshot);
  const raw = JSON.stringify({ version: SCHEMA_VERSION, savedAt: new Date().toISOString(), ...clean });
  if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) {
    throw new Error('Data is too large to save');
  }
  return raw;
}

function parseSnapshot(raw) {
  return validateSnapshot(JSON.parse(raw));
}

/** Shape check shared by saves, loads and imports. Throws on anything unusable. */
function validateSnapshot(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Expected a JSON object');
  }
  if (!Array.isArray(input.tasks)) {
    throw new Error('Missing "tasks" list');
  }
  const tasks = input.tasks.filter(
    (t) => t && typeof t === 'object' && !Array.isArray(t) && typeof t.title === 'string'
  );
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const sessions = Array.isArray(input.sessions)
    ? input.sessions.filter((s) => isObj(s) && Number.isFinite(Number(s.minutes))).slice(-5000)
    : [];
  return {
    tasks,
    profile: isObj(input.profile) ? input.profile : null,
    settings: isObj(input.settings) ? input.settings : null,
    sessions,
  };
}

async function atomicWrite(file, contents) {
  const tmp = `${file}.tmp`;
  await fsp.writeFile(tmp, contents, 'utf8');
  // On Windows, antivirus/indexers can briefly lock the target; retry a few times.
  for (let attempt = 0; ; attempt += 1) {
    try {
      await fsp.rename(tmp, file);
      return;
    } catch (err) {
      if (attempt >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
    }
  }
}

module.exports = { DataStore, validateSnapshot, MAX_BYTES };
