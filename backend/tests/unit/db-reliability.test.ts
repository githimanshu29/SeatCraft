import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDbPool, createDbPool } from '../../src/db/client.js';
import { resolveMigrationsFolder } from '../../src/db/migrate.js';

describe('DB reliability (Section 9)', () => {
  const originalCwd = process.cwd();

  afterEach(() => {
    process.chdir(originalCwd);
  });

  it('attaches an error listener on createDbPool so idle pool errors do not crash Node', async () => {
    const onError = vi.fn();
    const pool = createDbPool('postgresql://seatcraft:seatcraft@127.0.0.1:5432/unused', 2, onError);
    try {
      expect(pool.listenerCount('error')).toBeGreaterThanOrEqual(1);
      const err = new Error('terminating connection due to administrator command');
      expect(() => pool.emit('error', err, {} as never)).not.toThrow();
      expect(onError).toHaveBeenCalledWith(err);
    } finally {
      await closeDbPool(pool);
    }
  });

  it('resolves the Drizzle migrations folder cleanly even when cwd is outside backend/', () => {
    process.chdir(os.tmpdir());
    const resolved = resolveMigrationsFolder(path.resolve(originalCwd, 'dist', 'db'));
    expect(fs.existsSync(path.join(resolved, 'meta', '_journal.json'))).toBe(true);
  });
});
