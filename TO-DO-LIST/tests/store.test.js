// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { DataStore } = require('../electron/store.js');

const dirs = [];
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-store-'));
  dirs.push(d);
  return d;
};
afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('DataStore', () => {
  it('returns null data on first run', async () => {
    expect(await new DataStore(tmp()).load()).toEqual({ data: null, recoveredFrom: null });
  });

  it('coalesces rapid saves (last one wins) and writes a daily backup', async () => {
    const dir = tmp();
    const s = new DataStore(dir);
    await Promise.all(Array.from({ length: 30 }, (_, i) => s.save({ tasks: [{ title: `t${i}` }] })));
    const { data } = await s.load();
    expect(data.tasks[0].title).toBe('t29');
    expect(fs.readdirSync(path.join(dir, 'backups'))).toHaveLength(1);
  });

  it('keeps sessions and drops malformed tasks', async () => {
    const s = new DataStore(tmp());
    await s.save({ tasks: [{ title: 'ok' }, null, 5, { nope: 1 }], sessions: [{ minutes: 25 }, 'x'] });
    const { data } = await s.load();
    expect(data.tasks).toHaveLength(1);
    expect(data.sessions).toHaveLength(1);
  });

  it('rejects snapshots without a task list', () => {
    expect(() => new DataStore(tmp()).save({ profile: {} })).toThrow(/tasks/);
  });

  it('recovers from a corrupt file using the newest backup', async () => {
    const dir = tmp();
    const s = new DataStore(dir);
    await s.save({ tasks: [{ title: 'safe' }] });
    await s.load(); // creates today's backup
    fs.writeFileSync(s.file, '{not json');
    const r = await s.load();
    expect(r.recoveredFrom).toMatch(/^atelier-\d{4}-\d{2}-\d{2}\.json$/);
    expect(r.data.tasks[0].title).toBe('safe');
    expect(fs.readdirSync(dir).some((n) => n.includes('.corrupt-'))).toBe(true);
  });

  it('peek reads without side effects', async () => {
    const dir = tmp();
    const s = new DataStore(dir);
    expect(await s.peek()).toBeNull();
    await s.save({ tasks: [], settings: { theme: 'nordic' } });
    expect((await s.peek()).settings.theme).toBe('nordic');
    expect(fs.existsSync(path.join(dir, 'backups'))).toBe(false);
  });
});
